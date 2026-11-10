package io.github.georgiorgeo.scoutcentre.security;

import java.util.Optional;
import java.util.UUID;

import io.github.georgiorgeo.scoutcentre.centre.AppUser;
import io.github.georgiorgeo.scoutcentre.centre.AppUserRepository;
import io.github.georgiorgeo.scoutcentre.centre.CentreMember;
import io.github.georgiorgeo.scoutcentre.centre.CentreMemberRepository;
import io.github.georgiorgeo.scoutcentre.centre.CentreRole;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

/**
 * Answers "may the signed-in person touch this centre?". The signed-in person is
 * identified by email, whichever login method produced it.
 */
@Component("access")
public class CentreAccess {

	private final AppUserRepository users;

	private final CentreMemberRepository members;

	CentreAccess(AppUserRepository users, CentreMemberRepository members) {
		this.users = users;
		this.members = members;
	}

	public boolean member(UUID centreId) {
		return role(centreId).isPresent();
	}

	public boolean leader(UUID centreId) {
		return role(centreId).filter(r -> r == CentreRole.LEADER).isPresent();
	}

	public AppUser currentUser() {
		return findCurrentUser().orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Unknown user"));
	}

	private Optional<CentreRole> role(UUID centreId) {
		return findCurrentUser().flatMap(u -> members.findById(new CentreMember.Key(centreId, u.getId())))
			.map(CentreMember::getRole);
	}

	private Optional<AppUser> findCurrentUser() {
		Authentication auth = SecurityContextHolder.getContext().getAuthentication();
		if (auth == null || !auth.isAuthenticated() || auth.getName() == null) {
			return Optional.empty();
		}
		return users.findByEmail(auth.getName().toLowerCase());
	}

}
