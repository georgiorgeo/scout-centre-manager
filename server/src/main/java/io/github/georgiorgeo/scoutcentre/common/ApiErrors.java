package io.github.georgiorgeo.scoutcentre.common;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

public final class ApiErrors {

	private ApiErrors() {
	}

	public static ResponseStatusException notFound(String what) {
		return new ResponseStatusException(HttpStatus.NOT_FOUND, what + " not found");
	}

	public static ResponseStatusException conflict(String why) {
		return new ResponseStatusException(HttpStatus.CONFLICT, why);
	}

	public static ResponseStatusException badRequest(String why) {
		return new ResponseStatusException(HttpStatus.BAD_REQUEST, why);
	}

}
