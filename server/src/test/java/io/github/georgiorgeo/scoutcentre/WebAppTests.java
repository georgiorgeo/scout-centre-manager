package io.github.georgiorgeo.scoutcentre;

import org.junit.jupiter.api.Test;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.forwardedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** The browser app is served by the server; src/test/resources/static stands in for the real build. */
class WebAppTests extends ApiTestBase {

	@Test
	void appShellLoadsWithoutSigningIn() throws Exception {
		// Spring Boot's welcome page forwards "/" to index.html, which the handler below then serves.
		mvc.perform(get("/")).andExpect(status().isOk()).andExpect(forwardedUrl("index.html"));
		mvc.perform(get("/index.html"))
			.andExpect(status().isOk())
			.andExpect(content().string(containsString("test app shell")));
	}

	@Test
	void appRoutesGetTheShellAndAreAlwaysRechecked() throws Exception {
		mvc.perform(get("/bookings/1234/roster"))
			.andExpect(status().isOk())
			.andExpect(content().string(containsString("test app shell")))
			.andExpect(header().string("Cache-Control", "no-cache"));
	}

	@Test
	void missingFilesAreNotFound() throws Exception {
		mvc.perform(get("/assets/gone-1234.js")).andExpect(status().isNotFound());
		mvc.perform(get("/nothing.png")).andExpect(status().isNotFound());
	}

	@Test
	void unknownServerPathsAreNotTheApp() throws Exception {
		mvc.perform(get("/api/nothing")).andExpect(status().isUnauthorized());
		getAs(leader, "/api/nothing").andExpect(status().isNotFound());
		getAs(leader, "/v3/nothing").andExpect(status().isNotFound());
	}

}
