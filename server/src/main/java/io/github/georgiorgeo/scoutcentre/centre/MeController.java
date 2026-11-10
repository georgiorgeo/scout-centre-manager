package io.github.georgiorgeo.scoutcentre.centre;

import java.util.List;
import java.util.UUID;

import io.github.georgiorgeo.scoutcentre.security.CentreAccess;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class MeController {

	record Membership(UUID centreId, String centreName, String category, CentreRole role) {
	}

	record Me(UUID id, String email, String displayName, List<Membership> memberships) {
	}

	private final CentreAccess access;

	private final CentreMemberRepository members;

	private final CentreRepository centres;

	MeController(CentreAccess access, CentreMemberRepository members, CentreRepository centres) {
		this.access = access;
		this.members = members;
		this.centres = centres;
	}

	@GetMapping("/api/me")
	Me me() {
		AppUser user = access.currentUser();
		List<Membership> memberships = members.findByIdUserId(user.getId()).stream().map(m -> {
			Centre c = centres.findById(m.getId().centreId()).orElseThrow();
			return new Membership(c.getId(), c.getName(), c.getCategory(), m.getRole());
		}).toList();
		return new Me(user.getId(), user.getEmail(), user.getDisplayName(), memberships);
	}

}
