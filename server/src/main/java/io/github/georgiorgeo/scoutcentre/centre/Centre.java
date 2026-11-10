package io.github.georgiorgeo.scoutcentre.centre;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;

@Entity
public class Centre {

	@Id
	private UUID id;

	private String name;

	/** T19 category: A to E. */
	private String category;

	private Instant createdAt = Instant.now();

	protected Centre() {
	}

	public Centre(UUID id, String name, String category) {
		this.id = id;
		this.name = name;
		this.category = category;
	}

	public UUID getId() {
		return id;
	}

	public String getName() {
		return name;
	}

	public String getCategory() {
		return category;
	}

}
