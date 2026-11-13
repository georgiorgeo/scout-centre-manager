package io.github.georgiorgeo.scoutcentre.centre;

import java.util.UUID;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Development only: one made-up centre with a leader and a co-manager. */
@Component
@Profile("dev")
@Order(1)
class DevDataSeeder implements ApplicationRunner {

	private final CentreRepository centres;

	private final AppUserRepository users;

	private final CentreMemberRepository members;

	DevDataSeeder(CentreRepository centres, AppUserRepository users, CentreMemberRepository members) {
		this.centres = centres;
		this.users = users;
		this.members = members;
	}

	@Override
	@Transactional
	public void run(ApplicationArguments args) {
		if (centres.count() > 0) {
			return;
		}
		Centre centre = centres.save(new Centre(UUID.randomUUID(), "Π.Κ. Δοκιμαστικό", "A"));
		add(centre, "leader@example.test", "Δοκιμαστικός Αρχηγός", CentreRole.LEADER);
		add(centre, "comanager@example.test", "Δοκιμαστικός Συνυπεύθυνος", CentreRole.CO_MANAGER);
	}

	private void add(Centre centre, String email, String name, CentreRole role) {
		AppUser user = users.save(new AppUser(UUID.randomUUID(), email, name));
		members.save(new CentreMember(centre.getId(), user.getId(), role));
	}

}
