package io.github.georgiorgeo.scoutcentre.security;

import io.github.georgiorgeo.scoutcentre.centre.AppUser;
import io.github.georgiorgeo.scoutcentre.centre.AppUserRepository;

import org.springframework.security.oauth2.client.oidc.userinfo.OidcUserRequest;
import org.springframework.security.oauth2.client.oidc.userinfo.OidcUserService;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserService;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.oidc.user.DefaultOidcUser;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.stereotype.Component;

/**
 * Lets a Google account in only if a leader has given its email access. Google has
 * already checked the password; this decides whether the person belongs here.
 */
@Component
class GoogleUsers implements OAuth2UserService<OidcUserRequest, OidcUser> {

	static final String NOT_REGISTERED = "not_registered";

	static final String UNVERIFIED_EMAIL = "unverified_email";

	private final OidcUserService google = new OidcUserService();

	private final AppUserRepository users;

	GoogleUsers(AppUserRepository users) {
		this.users = users;
	}

	@Override
	public OidcUser loadUser(OidcUserRequest request) {
		OidcUser account = google.loadUser(request);
		admit(account.getEmail(), account.getEmailVerified(), account.getFullName());
		return new DefaultOidcUser(account.getAuthorities(), account.getIdToken(), account.getUserInfo(), "email");
	}

	/** The app user behind a Google account, or a refusal. */
	AppUser admit(String email, Boolean emailVerified, String fullName) {
		if (email == null || !Boolean.TRUE.equals(emailVerified)) {
			throw new OAuth2AuthenticationException(new OAuth2Error(UNVERIFIED_EMAIL));
		}
		AppUser user = users.findByEmail(email.toLowerCase())
			.orElseThrow(() -> new OAuth2AuthenticationException(new OAuth2Error(NOT_REGISTERED)));
		user.nameFromSignIn(fullName);
		return users.save(user);
	}

}
