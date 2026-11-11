package io.github.georgiorgeo.scoutcentre.booking;

import java.time.LocalDate;
import java.util.UUID;

import io.github.georgiorgeo.scoutcentre.ApiTestBase;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.springframework.beans.factory.annotation.Autowired;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class BookingApiTests extends ApiTestBase {

	private final UUID plateau = UUID.randomUUID();

	@BeforeEach
	void createSpace() throws Exception {
		putAs(leader, base() + "/spaces/" + plateau, """
				{"name": "Πλατώ 1", "kind": "PLATEAU", "capacity": 40, "active": true}""")
			.andExpect(status().isOk());
	}

	private String application(String unit, String arrival, String departure, String headcounts) {
		return """
				{"priority": false, "applicantName": "Fake Applicant", "applicantRole": "Αρχηγός Ομάδας",
				 "unitName": "%s", "regionalOffice": "Π.Ε. Δοκιμής", "purpose": "Κατασκήνωση",
				 "stayType": "OUTDOOR", "arrival": "%s", "departure": "%s", "minors": 20, "adults": 4,
				 "wantsPlateau": true, "wantsDorm": false, "wantsKitchen": true, "wantsTents": false,
				 "rulesAccepted": true, "leaderName": "Fake Leader", "leaderPhone": "0000000000",
				 "leaderEmail": "fake.leader@example.test", "expectedTotal": 300.00,
				 "requestedOn": "2027-01-10", "spaceIds": ["%s"], "headcounts": %s}"""
			.formatted(unit, arrival, departure, plateau, headcounts);
	}

	private UUID apply(String unit, String arrival, String departure) throws Exception {
		UUID id = UUID.randomUUID();
		putAs(coManager, base() + "/bookings/" + id, application(unit, arrival, departure, "[]"))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.status").value("REQUESTED"))
			.andExpect(jsonPath("$.depositDue").value(100.00));
		return id;
	}

	@Test
	void onlyTheLeaderDecidesAndSettingsAreLeaderOnly() throws Exception {
		UUID id = apply("1ο Σύστημα", "2027-07-01", "2027-07-10");
		postAs(coManager, base() + "/bookings/" + id + "/approve", "{}").andExpect(status().isForbidden());
		postAs(outsider, base() + "/bookings/" + id + "/approve", "{}").andExpect(status().isForbidden());
		putAs(coManager, base() + "/fees/" + UUID.randomUUID(), """
				{"name": "Διανυκτέρευση", "basis": "PER_PERSON_NIGHT", "amount": 2.50, "active": true}""")
			.andExpect(status().isForbidden());
		postAs(leader, base() + "/bookings/" + id + "/approve", """
				{"approvalNo": "12/2027"}""").andExpect(status().isOk())
			.andExpect(jsonPath("$.status").value("APPROVED"))
			.andExpect(jsonPath("$.approvalNo").value("12/2027"));
	}

	@Test
	void approvalIsRefusedWhenTheSpaceIsTakenButChangeoverDayIsAllowed() throws Exception {
		UUID first = apply("1ο Σύστημα", "2027-07-01", "2027-07-10");
		UUID overlapping = apply("2ο Σύστημα", "2027-07-09", "2027-07-12");
		UUID changeover = apply("3ο Σύστημα", "2027-07-10", "2027-07-15");
		postAs(leader, base() + "/bookings/" + first + "/approve", "{}").andExpect(status().isOk());
		postAs(leader, base() + "/bookings/" + overlapping + "/approve", "{}").andExpect(status().isConflict())
			.andExpect(jsonPath("$.detail", containsString("1ο Σύστημα")));
		postAs(leader, base() + "/bookings/" + changeover + "/approve", "{}").andExpect(status().isOk());

		// Moving an approved booking onto taken nights is refused and changes nothing.
		putAs(leader, base() + "/bookings/" + changeover, application("3ο Σύστημα", "2027-07-05", "2027-07-15", "[]"))
			.andExpect(status().isConflict());
		getAs(leader, base() + "/bookings/" + changeover).andExpect(jsonPath("$.arrival").value("2027-07-10"));

		// Once the first group cancels, its nights are free again.
		postAs(leader, base() + "/bookings/" + first + "/cancel", "{}").andExpect(status().isOk());
		UUID replacement = apply("4ο Σύστημα", "2027-07-02", "2027-07-08");
		postAs(leader, base() + "/bookings/" + replacement + "/approve", "{}").andExpect(status().isOk());
	}

	@Test
	void finishedBookingCannotChange() throws Exception {
		UUID id = apply("1ο Σύστημα", "2027-07-01", "2027-07-10");
		postAs(leader, base() + "/bookings/" + id + "/reject", """
				{"note": "Κλειστό για συντήρηση"}""").andExpect(jsonPath("$.status").value("REJECTED"));
		putAs(leader, base() + "/bookings/" + id, application("1ο Σύστημα", "2027-08-01", "2027-08-10", "[]"))
			.andExpect(status().isConflict());
		postAs(leader, base() + "/bookings/" + id + "/approve", "{}").andExpect(status().isConflict());
	}

	@Test
	void invalidApplicationIsRejected() throws Exception {
		putAs(leader, base() + "/bookings/" + UUID.randomUUID(), application("x", "2027-07-10", "2027-07-01", "[]"))
			.andExpect(status().isBadRequest());
		putAs(leader, base() + "/bookings/" + UUID.randomUUID(), application(" ", "2027-07-01", "2027-07-10", "[]"))
			.andExpect(status().isBadRequest());
	}

	@Test
	void paymentsLoansAndRosterBelongToTheBooking() throws Exception {
		UUID id = apply("1ο Σύστημα", "2027-07-01", "2027-07-10");
		String booking = base() + "/bookings/" + id;

		putAs(coManager, booking + "/payments/" + UUID.randomUUID(), """
				{"kind": "DEPOSIT", "method": "EBANKING", "amount": 100.00, "receiptNo": "A-1",
				 "paidOn": "2027-02-01"}""").andExpect(status().isOk());
		putAs(coManager, booking + "/payments/" + UUID.randomUUID(), """
				{"kind": "REFUND", "method": "CASH", "amount": 10.00, "paidOn": "2027-07-10"}""")
			.andExpect(status().isOk());

		UUID category = UUID.randomUUID();
		UUID item = UUID.randomUUID();
		putAs(leader, base() + "/inventory/categories/" + category, """
				{"name": "Σκηνές", "sortOrder": 1}""").andExpect(status().isOk());
		putAs(leader, base() + "/inventory/items/" + item, """
				{"categoryId": "%s", "name": "Σκηνή 4 ατόμων", "unit": "τεμ.", "lendable": true, "archived": false}"""
			.formatted(category)).andExpect(status().isOk());
		putAs(coManager, booking + "/loans/" + UUID.randomUUID(), """
				{"itemId": "%s", "quantityOut": 3, "lentOn": "2027-07-01"}""".formatted(item))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.itemName").value("Σκηνή 4 ατόμων"));
		putAs(coManager, booking + "/loans/" + UUID.randomUUID(), """
				{"itemId": "%s", "quantityOut": 1, "lentOn": "2027-07-01"}""".formatted(UUID.randomUUID()))
			.andExpect(status().isNotFound());

		putAs(coManager, booking + "/participants/" + UUID.randomUUID(), """
				{"fullName": "Fake Scout", "sepMemberNo": "000000", "minor": true,
				 "guardianNames": "Fake Parent", "guardianPhone": "0000000000"}""").andExpect(status().isOk());

		getAs(leader, booking).andExpect(jsonPath("$.paidTotal").value(90.00))
			.andExpect(jsonPath("$.payments", hasSize(2)))
			.andExpect(jsonPath("$.loans", hasSize(1)));
		getAs(leader, booking + "/participants").andExpect(jsonPath("$", hasSize(1)));
		getAs(outsider, booking + "/participants").andExpect(status().isForbidden());

		mvc.perform(delete(booking + "/participants").with(user(coManager)).with(csrf()))
			.andExpect(status().isForbidden());
		mvc.perform(delete(booking + "/participants").with(user(leader)).with(csrf()))
			.andExpect(status().isNoContent());
		getAs(leader, booking + "/participants").andExpect(jsonPath("$", hasSize(0)));
	}

	@Autowired
	RosterRetention retention;

	@Test
	void rosterIsDeletedThirtyDaysAfterDeparture() throws Exception {
		UUID id = apply("1ο Σύστημα", "2027-07-01", "2027-07-10");
		String roster = base() + "/bookings/" + id + "/participants";
		putAs(coManager, roster + "/" + UUID.randomUUID(), """
				{"fullName": "Fake Scout", "minor": true}""").andExpect(status().isOk());

		retention.purge(LocalDate.parse("2027-08-09"));
		getAs(leader, roster).andExpect(jsonPath("$", hasSize(1)));
		retention.purge(LocalDate.parse("2027-08-10"));
		getAs(leader, roster).andExpect(jsonPath("$", hasSize(0)));
	}

	@Test
	void dayFeesAndCentreContactAreSetByTheLeader() throws Exception {
		putAs(leader, base() + "/fees/" + UUID.randomUUID(), """
				{"name": "Βενζίνη", "basis": "PER_DAY", "amount": 10.00, "active": true}""")
			.andExpect(status().isOk());

		String contact = """
				{"contactPhone": "0000000000", "contactEmail": "centre@example.test"}""";
		putAs(coManager, base() + "/contact", contact).andExpect(status().isForbidden());
		putAs(leader, base() + "/contact", contact).andExpect(status().isOk());
		getAs(coManager, "/api/me").andExpect(jsonPath("$.memberships[0].contactEmail").value("centre@example.test"));
		putAs(leader, base() + "/contact", """
				{"contactPhone": "", "contactEmail": "not an address"}""").andExpect(status().isBadRequest());
	}

	@Test
	void yearlyStatisticsCountApprovedAndCompletedStays() throws Exception {
		UUID counted = UUID.randomUUID();
		putAs(leader, base() + "/bookings/" + counted, application("1ο Σύστημα", "2027-07-01", "2027-07-04", """
				[{"branch": "SCOUTS", "men": 10, "women": 8}, {"branch": "ADULT_LEADERS", "men": 2, "women": 2}]"""))
			.andExpect(status().isOk());
		postAs(leader, base() + "/bookings/" + counted + "/approve", "{}").andExpect(status().isOk());
		postAs(leader, base() + "/bookings/" + counted + "/complete", "").andExpect(status().isOk());
		// Still waiting, so not counted.
		apply("2ο Σύστημα", "2027-08-01", "2027-08-05");

		getAs(leader, base() + "/statistics?year=2027").andExpect(jsonPath("$.stays").value(1))
			.andExpect(jsonPath("$.people").value(22))
			.andExpect(jsonPath("$.personNights").value(66))
			.andExpect(jsonPath("$.byBranch", hasSize(2)))
			.andExpect(jsonPath("$.byBranch[?(@.branch == 'SCOUTS')].women").value(8))
			.andExpect(jsonPath("$.byStayType[0].stayType").value("OUTDOOR"));
		getAs(leader, base() + "/statistics?year=2026").andExpect(jsonPath("$.stays").value(0));
		getAs(leader, base() + "/bookings?year=2027").andExpect(jsonPath("$", hasSize(2)));
	}

	@Test
	void seasonChecklistIsStoredPerYear() throws Exception {
		getAs(leader, base() + "/seasons/2027").andExpect(jsonPath("$.policeNotifiedOn").isEmpty());
		putAs(coManager, base() + "/seasons/2027", """
				{"policeNotifiedOn": "2027-05-20"}""").andExpect(status().isOk());
		putAs(coManager, base() + "/seasons/2027", """
				{"policeNotifiedOn": "2027-05-21", "evacuationPlanReviewedOn": "2027-05-22"}""")
			.andExpect(status().isOk());
		getAs(leader, base() + "/seasons/2027").andExpect(jsonPath("$.policeNotifiedOn").value("2027-05-21"))
			.andExpect(jsonPath("$.evacuationPlanReviewedOn").value("2027-05-22"));
	}

}
