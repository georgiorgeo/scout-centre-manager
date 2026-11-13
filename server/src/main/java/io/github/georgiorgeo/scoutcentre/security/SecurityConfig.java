package io.github.georgiorgeo.scoutcentre.security;

import io.github.georgiorgeo.scoutcentre.centre.AppUserRepository;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.CsrfConfigurer;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.oauth2.client.web.DefaultOAuth2AuthorizationRequestResolver;
import org.springframework.security.oauth2.client.web.OAuth2AuthorizationRequestRedirectFilter;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;

@Configuration
@EnableMethodSecurity
class SecurityConfig {

	@Bean
	SecurityFilterChain securityFilterChain(HttpSecurity http, Environment env,
			ObjectProvider<ClientRegistrationRepository> google, GoogleUsers googleUsers) throws Exception {
		http.authorizeHttpRequests(a -> a.requestMatchers("/api/**", "/v3/api-docs/**")
			.authenticated()
			.anyRequest()
			.permitAll())
			.csrf(CsrfConfigurer::spa)
			.exceptionHandling(e -> e.defaultAuthenticationEntryPointFor(
					new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED),
					PathPatternRequestMatcher.withDefaults().matcher("/api/**")));
		boolean dev = env.acceptsProfiles(Profiles.of("dev"));
		if (dev) {
			http.formLogin(Customizer.withDefaults());
		}
		ClientRegistrationRepository registrations = google.getIfAvailable();
		if (registrations != null) {
			http.oauth2Login(o -> {
				o.authorizationEndpoint(a -> a.authorizationRequestResolver(chooseAccount(registrations)));
				o.userInfoEndpoint(u -> u.oidcUserService(googleUsers));
				// Refused accounts land on the app's sign-in screen, which explains why.
				o.failureUrl("/?signin=denied");
				// In development /login also offers the test accounts; otherwise it goes straight to Google.
				if (!dev) {
					o.loginPage("/login");
				}
			});
		}
		return http.build();
	}

	/** Always ask which Google account to use: centres share phones and tablets. */
	private static DefaultOAuth2AuthorizationRequestResolver chooseAccount(ClientRegistrationRepository registrations) {
		var resolver = new DefaultOAuth2AuthorizationRequestResolver(registrations,
				OAuth2AuthorizationRequestRedirectFilter.DEFAULT_AUTHORIZATION_REQUEST_BASE_URI);
		resolver.setAuthorizationRequestCustomizer(c -> c.additionalParameters(p -> p.put("prompt", "select_account")));
		return resolver;
	}

	/** Development login: any seeded user, one shared password. */
	@Bean
	@Profile("dev")
	UserDetailsService devUsers(AppUserRepository users, @Value("${app.dev.password}") String password) {
		return email -> users.findByEmail(email.toLowerCase())
			.map(u -> User.withUsername(u.getEmail()).password("{noop}" + password).roles("USER").build())
			.orElseThrow(() -> new UsernameNotFoundException(email));
	}

	/** Outside development there are no passwords at all; sign-in is with Google. */
	@Bean
	@Profile("!dev")
	UserDetailsService noPasswordUsers() {
		return email -> {
			throw new UsernameNotFoundException(email);
		};
	}

}
