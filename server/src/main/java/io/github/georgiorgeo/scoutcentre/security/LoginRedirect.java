package io.github.georgiorgeo.scoutcentre.security;

import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

/** Outside development the app's sign-in button leads straight to Google. */
@Controller
@Profile("!dev")
@ConditionalOnExpression("!'${app.google.client-id:}'.isBlank() and !'${app.google.client-secret:}'.isBlank()")
class LoginRedirect {

	@GetMapping("/login")
	String login() {
		return "redirect:/oauth2/authorization/" + GoogleSignIn.REGISTRATION;
	}

}
