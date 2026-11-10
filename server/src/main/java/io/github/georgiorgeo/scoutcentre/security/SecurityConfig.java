package io.github.georgiorgeo.scoutcentre.security;

import io.github.georgiorgeo.scoutcentre.centre.AppUserRepository;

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
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;

@Configuration
@EnableMethodSecurity
class SecurityConfig {

	@Bean
	SecurityFilterChain securityFilterChain(HttpSecurity http, Environment env) throws Exception {
		http.authorizeHttpRequests(a -> a.requestMatchers("/api/**", "/v3/api-docs/**")
			.authenticated()
			.anyRequest()
			.permitAll())
			.csrf(CsrfConfigurer::spa)
			.exceptionHandling(e -> e.defaultAuthenticationEntryPointFor(
					new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED),
					PathPatternRequestMatcher.withDefaults().matcher("/api/**")));
		if (env.acceptsProfiles(Profiles.of("dev"))) {
			http.formLogin(Customizer.withDefaults());
		}
		return http.build();
	}

	/** Development login: any seeded user, one shared password. */
	@Bean
	@Profile("dev")
	UserDetailsService devUsers(AppUserRepository users, @Value("${app.dev.password}") String password) {
		return email -> users.findByEmail(email.toLowerCase())
			.map(u -> User.withUsername(u.getEmail()).password("{noop}" + password).roles("USER").build())
			.orElseThrow(() -> new UsernameNotFoundException(email));
	}

	/** Outside development there are no passwords at all; sign-in will be OpenID Connect. */
	@Bean
	@Profile("!dev")
	UserDetailsService noPasswordUsers() {
		return email -> {
			throw new UsernameNotFoundException(email);
		};
	}

}
