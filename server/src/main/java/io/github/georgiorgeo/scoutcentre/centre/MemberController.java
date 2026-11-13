package io.github.georgiorgeo.scoutcentre.centre;

import java.util.Comparator;
import java.util.List;
import java.util.UUID;

import io.github.georgiorgeo.scoutcentre.common.ApiErrors;
import io.github.georgiorgeo.scoutcentre.security.CentreAccess;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Who may sign in to a centre. The leader gives access by Google email address; the
 * person's name fills in on their first sign-in.
 */
@RestController
class MemberController {

	record Member(UUID userId, String email, String displayName, CentreRole role) {
	}

	record MemberInput(@NotBlank @Email @Size(max = 200) String email, @NotNull CentreRole role) {

		/** Addresses pasted from contacts often carry spaces. */
		MemberInput {
			email = email == null ? null : email.strip();
		}

	}

	private final CentreAccess access;

	private final AppUserRepository users;

	private final CentreMemberRepository members;

	MemberController(CentreAccess access, AppUserRepository users, CentreMemberRepository members) {
		this.access = access;
		this.users = users;
		this.members = members;
	}

	@GetMapping("/api/centres/{centreId}/members")
	@PreAuthorize("@access.member(#centreId)")
	List<Member> list(@PathVariable UUID centreId) {
		return members.findByIdCentreId(centreId)
			.stream()
			.map(m -> view(users.findById(m.getId().userId()).orElseThrow(), m.getRole()))
			.sorted(Comparator.comparing(Member::role).thenComparing(Member::email))
			.toList();
	}

	/** Gives an email access, or changes its role. Doing it twice changes nothing. */
	@PostMapping("/api/centres/{centreId}/members")
	@PreAuthorize("@access.leader(#centreId)")
	@Transactional
	Member grant(@PathVariable UUID centreId, @Valid @RequestBody MemberInput input) {
		String email = input.email().strip().toLowerCase();
		AppUser user = users.findByEmail(email).orElseGet(() -> users.save(new AppUser(UUID.randomUUID(), email, email)));
		if (user.getId().equals(access.currentUser().getId()) && input.role() != CentreRole.LEADER) {
			throw ApiErrors.conflict("A leader cannot step down themselves");
		}
		CentreMember member = members.findById(new CentreMember.Key(centreId, user.getId()))
			.orElseGet(() -> new CentreMember(centreId, user.getId(), input.role()));
		member.setRole(input.role());
		members.save(member);
		return view(user, input.role());
	}

	@DeleteMapping("/api/centres/{centreId}/members/{userId}")
	@PreAuthorize("@access.leader(#centreId)")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	@Transactional
	void revoke(@PathVariable UUID centreId, @PathVariable UUID userId) {
		if (userId.equals(access.currentUser().getId())) {
			throw ApiErrors.conflict("A leader cannot remove themselves");
		}
		members.findById(new CentreMember.Key(centreId, userId)).ifPresent(members::delete);
	}

	private static Member view(AppUser u, CentreRole role) {
		return new Member(u.getId(), u.getEmail(), u.getDisplayName(), role);
	}

}
