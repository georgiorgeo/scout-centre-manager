package io.github.georgiorgeo.scoutcentre.security;

import io.github.georgiorgeo.scoutcentre.ApiTestBase;
import io.github.georgiorgeo.scoutcentre.centre.AppUser;
import io.github.georgiorgeo.scoutcentre.centre.AppUserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;

class GoogleUsersTests extends ApiTestBase {

	@Autowired
	GoogleUsers googleUsers;

	@Autowired
	AppUserRepository appUsers;

	@Test
	void anAccountWithAccessGetsIn() {
		AppUser user = googleUsers.admit(leader.toUpperCase(), true, "Γιώργος Παπαδόπουλος");
		assertThat(user.getEmail()).isEqualTo(leader);
	}

	@Test
	void anAccountWithoutAccessIsRefused() {
		assertThatThrownBy(() -> googleUsers.admit("stranger@gmail.com", true, "Stranger"))
			.isInstanceOf(OAuth2AuthenticationException.class)
			.extracting(e -> ((OAuth2AuthenticationException) e).getError().getErrorCode())
			.isEqualTo(GoogleUsers.NOT_REGISTERED);
	}

	@Test
	void anUnverifiedEmailIsRefused() {
		assertThatThrownBy(() -> googleUsers.admit(leader, false, "Someone"))
			.isInstanceOf(OAuth2AuthenticationException.class);
		assertThatThrownBy(() -> googleUsers.admit(null, true, "Someone"))
			.isInstanceOf(OAuth2AuthenticationException.class);
	}

	@Test
	void theFirstSignInReplacesTheEmailWithTheGoogleName() throws Exception {
		postAs(leader, base() + "/members", """
				{"email": "fresh@gmail.com", "role": "CO_MANAGER"}""");
		googleUsers.admit("fresh@gmail.com", true, "Μαρία Ιωάννου");
		getAs("fresh@gmail.com", "/api/me").andExpect(jsonPath("$.displayName").value("Μαρία Ιωάννου"));

		// A name someone already has is kept.
		googleUsers.admit("fresh@gmail.com", true, "Other Name");
		assertThat(appUsers.findByEmail("fresh@gmail.com").orElseThrow().getDisplayName()).isEqualTo("Μαρία Ιωάννου");
	}

}
