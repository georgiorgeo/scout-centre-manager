package io.github.georgiorgeo.scoutcentre.centre;

import io.github.georgiorgeo.scoutcentre.ApiTestBase;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class MemberApiTests extends ApiTestBase {

	@Autowired
	AppUserRepository appUsers;

	private String members() {
		return base() + "/members";
	}

	@Test
	void leaderGivesAccessByEmailAndTheNewPersonCanSignIn() throws Exception {
		postAs(leader, members(), """
				{"email": "  New.Person@Gmail.com ", "role": "CO_MANAGER"}""")
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.email").value("new.person@gmail.com"))
			.andExpect(jsonPath("$.displayName").value("new.person@gmail.com"));

		getAs("new.person@gmail.com", "/api/me").andExpect(jsonPath("$.memberships[0].role").value("CO_MANAGER"));
		getAs(coManager, members()).andExpect(jsonPath("$[*].email", hasItem("new.person@gmail.com")));
	}

	@Test
	void givingAccessTwiceChangesOnlyTheRole() throws Exception {
		postAs(leader, members(), """
				{"email": "twice@gmail.com", "role": "CO_MANAGER"}""").andExpect(status().isOk());
		postAs(leader, members(), """
				{"email": "twice@gmail.com", "role": "LEADER"}""").andExpect(jsonPath("$.role").value("LEADER"));
		getAs(leader, members()).andExpect(jsonPath("$[?(@.email == 'twice@gmail.com')].role").value("LEADER"));
	}

	@Test
	void onlyTheLeaderManagesAccess() throws Exception {
		String body = """
				{"email": "someone@gmail.com", "role": "CO_MANAGER"}""";
		postAs(coManager, members(), body).andExpect(status().isForbidden());
		postAs(outsider, members(), body).andExpect(status().isForbidden());
		getAs(outsider, members()).andExpect(status().isForbidden());
	}

	@Test
	void leaderRemovesAccessButNotTheirOwn() throws Exception {
		AppUser co = appUsers.findByEmail(coManager).orElseThrow();
		AppUser me = appUsers.findByEmail(leader).orElseThrow();

		mvc.perform(delete(members() + "/" + me.getId()).with(user(leader)).with(csrf()))
			.andExpect(status().isConflict());
		postAs(leader, members(), "{\"email\": \"" + leader + "\", \"role\": \"CO_MANAGER\"}")
			.andExpect(status().isConflict());

		mvc.perform(delete(members() + "/" + co.getId()).with(user(leader)).with(csrf()))
			.andExpect(status().isNoContent());
		getAs(leader, members()).andExpect(jsonPath("$[*].email", not(hasItem(coManager))));
		getAs(coManager, base() + "/inventory/items").andExpect(status().isForbidden());
	}

	@Test
	void badEmailIsRefused() throws Exception {
		postAs(leader, members(), """
				{"email": "not an email", "role": "CO_MANAGER"}""").andExpect(status().isBadRequest());
	}

}
