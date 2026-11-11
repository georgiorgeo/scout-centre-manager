package io.github.georgiorgeo.scoutcentre.centre;

import java.util.List;
import java.util.UUID;

import io.github.georgiorgeo.scoutcentre.security.CentreAccess;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Size;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
class MeController {

	record Membership(UUID centreId, String centreName, String category, CentreRole role, String contactPhone,
			String contactEmail) {
	}

	record Me(UUID id, String email, String displayName, List<Membership> memberships) {
	}

	record ContactInput(@Size(max = 40) String contactPhone, @Email @Size(max = 200) String contactEmail) {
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
		List<Membership> memberships = members.findByIdUserId(user.getId())
			.stream()
			.map(m -> membership(centres.findById(m.getId().centreId()).orElseThrow(), m.getRole()))
			.toList();
		return new Me(user.getId(), user.getEmail(), user.getDisplayName(), memberships);
	}

	/** The centre's contact details, set by its leader. */
	@PutMapping("/api/centres/{centreId}/contact")
	@PreAuthorize("@access.leader(#centreId)")
	@Transactional
	Membership setContact(@PathVariable UUID centreId, @Valid @RequestBody ContactInput input) {
		Centre c = centres.findById(centreId).orElseThrow();
		c.setContact(blankToNull(input.contactPhone()), blankToNull(input.contactEmail()));
		return membership(c, CentreRole.LEADER);
	}

	private static Membership membership(Centre c, CentreRole role) {
		return new Membership(c.getId(), c.getName(), c.getCategory(), role, c.getContactPhone(),
				c.getContactEmail());
	}

	private static String blankToNull(String s) {
		return s == null || s.isBlank() ? null : s.strip();
	}

}
