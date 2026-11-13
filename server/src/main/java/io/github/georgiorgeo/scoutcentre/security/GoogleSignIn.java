package io.github.georgiorgeo.scoutcentre.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.oauth2.client.CommonOAuth2Provider;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.oauth2.client.registration.InMemoryClientRegistrationRepository;

/**
 * Google as the sign-in provider, switched on only when the client id and secret are set.
 * Any Google account can be used; whether it gets in is decided by {@link GoogleUsers}.
 */
@Configuration
@ConditionalOnExpression("!'${app.google.client-id:}'.isBlank() and !'${app.google.client-secret:}'.isBlank()")
class GoogleSignIn {

	static final String REGISTRATION = "google";

	@Bean
	ClientRegistrationRepository clientRegistrationRepository(@Value("${app.google.client-id}") String clientId,
			@Value("${app.google.client-secret}") String clientSecret) {
		ClientRegistration google = CommonOAuth2Provider.GOOGLE.getBuilder(REGISTRATION)
			.clientId(clientId)
			.clientSecret(clientSecret)
			.scope("openid", "email", "profile")
			// The rest of the app knows people by email, as with every other login method.
			.userNameAttributeName("email")
			.build();
		return new InMemoryClientRegistrationRepository(google);
	}

}
