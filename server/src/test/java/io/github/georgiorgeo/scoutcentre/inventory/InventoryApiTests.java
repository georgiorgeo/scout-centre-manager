package io.github.georgiorgeo.scoutcentre.inventory;

import java.time.LocalDate;
import java.util.UUID;

import io.github.georgiorgeo.scoutcentre.ApiTestBase;
import org.junit.jupiter.api.Test;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class InventoryApiTests extends ApiTestBase {

	private final UUID category = UUID.randomUUID();

	private final UUID item = UUID.randomUUID();

	private final UUID count = UUID.randomUUID();

	private String inv() {
		return base() + "/inventory";
	}

	private void createItem() throws Exception {
		putAs(leader, inv() + "/categories/" + category, """
				{"name": "Υλικά Μαγειρείου", "sortOrder": 1}""").andExpect(status().isOk());
		putAs(leader, inv() + "/items/" + item, """
				{"categoryId": "%s", "name": "Κατσαρόλες Μεγάλες", "unit": "τεμ.", "lendable": false, "archived": false}""".formatted(category))
			.andExpect(status().isOk());
	}

	private String line(String quantity, String countedAt) {
		return """
				{"itemId": "%s", "quantity": %s, "countedAt": "%s"}""".formatted(item, quantity, countedAt);
	}

	@Test
	void anonymousIsRejected() throws Exception {
		mvc.perform(get(inv() + "/items")).andExpect(status().isUnauthorized());
	}

	@Test
	void memberOfAnotherCentreIsForbidden() throws Exception {
		getAs(outsider, inv() + "/items").andExpect(status().isForbidden());
		putAs(outsider, inv() + "/categories/" + category, """
				{"name": "x", "sortOrder": 0}""").andExpect(status().isForbidden());
	}

	@Test
	void writeWithoutCsrfTokenIsForbidden() throws Exception {
		mvc.perform(put(inv() + "/categories/" + category)
			.with(org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors
				.user(leader))
			.contentType("application/json")
			.content("""
					{"name": "x", "sortOrder": 0}""")).andExpect(status().isForbidden());
	}

	@Test
	void latestCountLineWinsAndRepeatedUploadChangesNothing() throws Exception {
		createItem();
		putAs(leader, inv() + "/counts/" + count, """
				{"label": "2026", "startedOn": "2026-05-01"}""").andExpect(status().isOk());

		UUID first = UUID.randomUUID();
		String lines = inv() + "/counts/" + count + "/lines/";
		putAs(leader, lines + first, line("5", "2026-05-01T10:00:00Z")).andExpect(status().isOk());
		// A second phone counted later and found one fewer.
		putAs(coManager, lines + UUID.randomUUID(), line("4", "2026-05-01T11:00:00Z")).andExpect(status().isOk());
		// The first phone retries its upload, with a different number by mistake.
		putAs(leader, lines + first, line("99", "2026-05-01T12:00:00Z")).andExpect(status().isOk())
			.andExpect(jsonPath("$.quantity").value(5));

		getAs(leader, inv() + "/counts/" + count).andExpect(jsonPath("$.lines", hasSize(1)))
			.andExpect(jsonPath("$.lines[0].quantity").value(4));
		getAs(leader, inv() + "/items").andExpect(jsonPath("$[0].lastQuantity").value(4))
			.andExpect(jsonPath("$[0].lastCountLabel").value("2026"));
	}

	@Test
	void closedCountRejectsNewLinesUntilLeaderReopens() throws Exception {
		createItem();
		putAs(leader, inv() + "/counts/" + count, """
				{"label": "2026", "startedOn": "2026-05-01"}""");
		String lines = inv() + "/counts/" + count + "/lines/";
		postAs(coManager, inv() + "/counts/" + count + "/close", "").andExpect(status().isOk());
		putAs(leader, lines + UUID.randomUUID(), line("1", "2026-05-02T10:00:00Z"))
			.andExpect(status().isConflict());

		postAs(coManager, inv() + "/counts/" + count + "/reopen", "").andExpect(status().isForbidden());
		postAs(leader, inv() + "/counts/" + count + "/reopen", "").andExpect(status().isOk());
		putAs(leader, lines + UUID.randomUUID(), line("1", "2026-05-02T10:00:00Z")).andExpect(status().isOk());
	}

	@Test
	void invalidInputIsRejected() throws Exception {
		createItem();
		putAs(leader, inv() + "/items/" + UUID.randomUUID(), """
				{"categoryId": "%s", "name": " ", "unit": "τεμ.", "lendable": false, "archived": false}""".formatted(category))
			.andExpect(status().isBadRequest());
		putAs(leader, inv() + "/items/" + UUID.randomUUID(), """
				{"categoryId": "%s", "name": "x", "unit": "τεμ.", "lendable": false, "archived": false}""".formatted(UUID.randomUUID()))
			.andExpect(status().isBadRequest());
		putAs(leader, inv() + "/counts/" + count, """
				{"label": "2026", "startedOn": "2026-05-01"}""");
		putAs(leader, inv() + "/counts/" + count + "/lines/" + UUID.randomUUID(),
				line("-1", "2026-05-01T10:00:00Z"))
			.andExpect(status().isBadRequest());
	}

	@Test
	void alertsListUnitsThatAreUnusableOrDueSoon() throws Exception {
		createItem();
		String units = inv() + "/items/" + item + "/units/";
		putAs(leader, units + UUID.randomUUID(), """
				{"label": "Fine", "state": "OK", "serviceDue": "%s"}""".formatted(LocalDate.now().plusYears(1)))
			.andExpect(status().isOk());
		putAs(leader, units + UUID.randomUUID(), """
				{"label": "Due", "state": "OK", "serviceDue": "%s"}""".formatted(LocalDate.now().plusDays(10)))
			.andExpect(status().isOk());
		putAs(leader, units + UUID.randomUUID(), """
				{"label": "Empty", "state": "EMPTY"}""").andExpect(status().isOk());

		getAs(leader, inv() + "/units").andExpect(jsonPath("$", hasSize(3)));
		getAs(leader, inv() + "/alerts").andExpect(jsonPath("$[*].unit.label", contains("Due", "Empty")))
			.andExpect(jsonPath("$[0].reasons", contains("SERVICE_DUE")))
			.andExpect(jsonPath("$[1].reasons", contains("EMPTY")));
	}

	@Test
	void archivedItemStaysListedAsArchived() throws Exception {
		createItem();
		putAs(leader, inv() + "/items/" + item, """
				{"categoryId": "%s", "name": "Κατσαρόλες", "unit": "τεμ.", "lendable": false, "archived": true}"""
			.formatted(category)).andExpect(jsonPath("$.archived").value(true));
		getAs(leader, inv() + "/items").andExpect(jsonPath("$[0].archived").value(true));
	}

}
