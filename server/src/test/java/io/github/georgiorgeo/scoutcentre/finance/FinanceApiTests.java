package io.github.georgiorgeo.scoutcentre.finance;

import java.util.UUID;

import io.github.georgiorgeo.scoutcentre.ApiTestBase;
import org.junit.jupiter.api.Test;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class FinanceApiTests extends ApiTestBase {

	private String plan() {
		return base() + "/plans/2027";
	}

	private String line(String kind, String category, String planned, String actual) {
		return """
				{"kind": "%s", "category": "%s", "description": "Fake line", "planned": %s, "actual": %s,
				 "sortOrder": 0}""".formatted(kind, category, planned, actual);
	}

	@Test
	void planTotalsCompareBudgetWithActualsAndRecordedBookingIncome() throws Exception {
		getAs(leader, plan()).andExpect(status().isNotFound());
		putAs(coManager, plan(), """
				{"notes": "Πρώτο σχέδιο"}""").andExpect(jsonPath("$.status").value("DRAFT"));
		putAs(coManager, plan() + "/lines/" + UUID.randomUUID(), line("INCOME", "BOOKINGS", "900.00", "null"))
			.andExpect(status().isOk());
		putAs(coManager, plan() + "/lines/" + UUID.randomUUID(), line("EXPENSE", "MAINTENANCE", "400.00", "120.50"))
			.andExpect(status().isOk());
		putAs(coManager, plan() + "/lines/" + UUID.randomUUID(), line("EXPENSE", "EQUIPMENT", "250.00", "null"))
			.andExpect(status().isOk());

		// A deposit recorded in the bookings module in the same year.
		UUID booking = UUID.randomUUID();
		putAs(leader, base() + "/bookings/" + booking, """
				{"priority": false, "applicantName": "Fake Applicant", "unitName": "1ο Σύστημα",
				 "stayType": "OUTDOOR", "arrival": "2027-07-01", "departure": "2027-07-10", "minors": 20,
				 "adults": 4, "wantsPlateau": true, "wantsDorm": false, "wantsKitchen": false,
				 "wantsTents": false, "rulesAccepted": true, "leaderName": "Fake Leader",
				 "requestedOn": "2027-01-10", "spaceIds": [], "headcounts": []}""").andExpect(status().isOk());
		putAs(leader, base() + "/bookings/" + booking + "/payments/" + UUID.randomUUID(), """
				{"kind": "DEPOSIT", "method": "EBANKING", "amount": 100.00, "paidOn": "2027-02-01"}""")
			.andExpect(status().isOk());

		getAs(leader, plan()).andExpect(jsonPath("$.plannedIncome").value(900.00))
			.andExpect(jsonPath("$.plannedExpense").value(650.00))
			.andExpect(jsonPath("$.actualIncome").value(0))
			.andExpect(jsonPath("$.actualExpense").value(120.50))
			.andExpect(jsonPath("$.recordedBookingIncome").value(100.00))
			.andExpect(jsonPath("$.lines", hasSize(3)));
		getAs(leader, base() + "/plans").andExpect(jsonPath("$[0].year").value(2027));
		getAs(outsider, plan()).andExpect(status().isForbidden());
	}

	@Test
	void approvedPlanFreezesPlannedAmountsButAcceptsActuals() throws Exception {
		UUID lineId = UUID.randomUUID();
		putAs(leader, plan(), "{}").andExpect(status().isOk());
		putAs(leader, plan() + "/lines/" + lineId, line("EXPENSE", "MAINTENANCE", "400.00", "null"))
			.andExpect(status().isOk());

		postAs(coManager, plan() + "/approve", "").andExpect(status().isForbidden());
		postAs(leader, plan() + "/approve", "").andExpect(jsonPath("$.status").value("APPROVED"));

		putAs(coManager, plan() + "/lines/" + lineId, line("EXPENSE", "MAINTENANCE", "999.00", "null"))
			.andExpect(status().isConflict());
		putAs(coManager, plan() + "/lines/" + UUID.randomUUID(), line("EXPENSE", "OTHER", "10.00", "null"))
			.andExpect(status().isConflict());
		putAs(coManager, plan() + "/lines/" + lineId, line("EXPENSE", "MAINTENANCE", "400.00", "380.00"))
			.andExpect(status().isOk());

		postAs(leader, plan() + "/reopen", "").andExpect(jsonPath("$.status").value("DRAFT"));
		putAs(coManager, plan() + "/lines/" + lineId, line("EXPENSE", "MAINTENANCE", "450.00", "380.00"))
			.andExpect(status().isOk());
	}

}
