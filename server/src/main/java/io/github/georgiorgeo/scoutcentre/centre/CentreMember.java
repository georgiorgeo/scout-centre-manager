package io.github.georgiorgeo.scoutcentre.centre;

import java.io.Serializable;
import java.util.UUID;

import jakarta.persistence.Embeddable;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;

@Entity
public class CentreMember {

	@Embeddable
	public record Key(UUID centreId, UUID userId) implements Serializable {
	}

	@EmbeddedId
	private Key id;

	@Enumerated(EnumType.STRING)
	private CentreRole role;

	protected CentreMember() {
	}

	public CentreMember(UUID centreId, UUID userId, CentreRole role) {
		this.id = new Key(centreId, userId);
		this.role = role;
	}

	public Key getId() {
		return id;
	}

	public CentreRole getRole() {
		return role;
	}

	public void setRole(CentreRole role) {
		this.role = role;
	}

}
