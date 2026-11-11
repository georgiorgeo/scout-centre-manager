package io.github.georgiorgeo.scoutcentre.booking;

import java.time.LocalDate;
import java.time.ZoneId;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.transaction.annotation.Transactional;

/**
 * Arrival rosters hold minors' personal data, so they are deleted 30 days after the group leaves.
 * Runs shortly after start-up and then every six hours, so a server that was off catches up.
 */
@Configuration
@EnableScheduling
class RosterRetention {

	static final int KEEP_DAYS = 30;

	private static final Logger log = LoggerFactory.getLogger(RosterRetention.class);

	private final ParticipantRepository participants;

	RosterRetention(ParticipantRepository participants) {
		this.participants = participants;
	}

	@Scheduled(initialDelayString = "PT1M", fixedDelayString = "PT6H")
	void run() {
		purge(LocalDate.now(ZoneId.of("Europe/Athens")));
	}

	/** Deletes the rosters of stays that departed more than {@value #KEEP_DAYS} days before {@code today}. */
	@Transactional
	int purge(LocalDate today) {
		int deleted = participants.deleteForDeparturesBefore(today.minusDays(KEEP_DAYS));
		if (deleted > 0) {
			log.info("Deleted {} roster entries older than {} days after departure", deleted, KEEP_DAYS);
		}
		return deleted;
	}

}
