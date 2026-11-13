package io.github.georgiorgeo.scoutcentre.centre;

import java.util.List;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Gives a new installation its first centre and leader, from settings. Runs at every
 * start and only adds what is missing, so it is safe to leave configured.
 */
@Component
@Order(2)
class CentreBootstrap implements ApplicationRunner {

	private static final Logger log = LoggerFactory.getLogger(CentreBootstrap.class);

	private static final List<String> CATEGORIES = List.of("A", "B", "C", "D", "E");

	private final CentreRepository centres;

	private final AppUserRepository users;

	private final CentreMemberRepository members;

	private final String leaderEmail;

	private final String centreName;

	private final String category;

	CentreBootstrap(CentreRepository centres, AppUserRepository users, CentreMemberRepository members,
			@Value("${app.bootstrap.leader-email:}") String leaderEmail,
			@Value("${app.bootstrap.centre-name:}") String centreName,
			@Value("${app.bootstrap.centre-category:A}") String category) {
		this.centres = centres;
		this.users = users;
		this.members = members;
		this.leaderEmail = leaderEmail.strip().toLowerCase();
		this.centreName = centreName.strip();
		this.category = category.strip().toUpperCase();
	}

	@Override
	@Transactional
	public void run(ApplicationArguments args) {
		if (leaderEmail.isEmpty()) {
			return;
		}
		Centre centre = findOrCreateCentre();
		if (centre == null) {
			return;
		}
		AppUser user = users.findByEmail(leaderEmail)
			.orElseGet(() -> users.save(new AppUser(UUID.randomUUID(), leaderEmail, leaderEmail)));
		CentreMember.Key key = new CentreMember.Key(centre.getId(), user.getId());
		CentreMember member = members.findById(key).orElse(null);
		if (member == null) {
			members.save(new CentreMember(centre.getId(), user.getId(), CentreRole.LEADER));
			log.info("Gave {} leader access to {}", leaderEmail, centre.getName());
		}
		else if (member.getRole() != CentreRole.LEADER) {
			member.setRole(CentreRole.LEADER);
			log.info("Made {} leader of {}", leaderEmail, centre.getName());
		}
	}

	private Centre findOrCreateCentre() {
		if (!centreName.isEmpty()) {
			return centres.findByName(centreName).orElseGet(this::createCentre);
		}
		List<Centre> all = centres.findAll();
		if (all.size() == 1) {
			return all.getFirst();
		}
		log.warn("APP_LEADER_EMAIL is set but APP_CENTRE_NAME is not, and there is not exactly one centre: nothing done");
		return null;
	}

	private Centre createCentre() {
		if (!CATEGORIES.contains(category)) {
			throw new IllegalStateException("APP_CENTRE_CATEGORY must be one of " + CATEGORIES + ", not " + category);
		}
		log.info("Created centre {}", centreName);
		return centres.save(new Centre(UUID.randomUUID(), centreName, category));
	}

}
