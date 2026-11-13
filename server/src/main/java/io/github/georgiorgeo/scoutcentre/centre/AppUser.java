package io.github.georgiorgeo.scoutcentre.centre;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;

@Entity
public class AppUser {

	@Id
	private UUID id;

	private String email;

	private String displayName;

	private Instant createdAt = Instant.now();

	protected AppUser() {
	}

	public AppUser(UUID id, String email, String displayName) {
		this.id = id;
		this.email = email.toLowerCase();
		this.displayName = displayName;
	}

	public UUID getId() {
		return id;
	}

	public String getEmail() {
		return email;
	}

	public String getDisplayName() {
		return displayName;
	}

	/**
	 * Someone given access by email gets that email as a name; their first sign-in
	 * replaces it with the name on their Google account.
	 */
	public void nameFromSignIn(String name) {
		if (name != null && !name.isBlank() && displayName.equalsIgnoreCase(email)) {
			this.displayName = name.strip();
		}
	}

}
