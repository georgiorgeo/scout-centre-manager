package io.github.georgiorgeo.scoutcentre.booking;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Yearly statistics that T19 §2.8 asks every centre to send on 31 December. Counts
 * stays that were approved or completed and that began in the year.
 */
@Service
@Transactional(readOnly = true)
public class StatisticsService {

	public record BranchTotal(Branch branch, int men, int women) {
	}

	public record StayTypeTotal(StayType stayType, int stays, int people, int personNights) {
	}

	public record YearStatistics(int year, int stays, int people, int personNights, List<BranchTotal> byBranch,
			List<StayTypeTotal> byStayType) {
	}

	private static final String STAYS = """
			from booking b
			where b.centre_id = :centreId and b.status in ('APPROVED', 'COMPLETED')
			  and b.arrival between :from and :to""";

	private final JdbcClient jdbc;

	StatisticsService(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	public YearStatistics forYear(UUID centreId, int year) {
		LocalDate from = LocalDate.of(year, 1, 1);
		LocalDate to = LocalDate.of(year, 12, 31);
		List<BranchTotal> byBranch = jdbc.sql("""
				select h.branch, sum(h.men), sum(h.women)
				from booking_headcount h
				where h.booking_id in (select b.id %s)
				group by h.branch order by h.branch""".formatted(STAYS))
			.param("centreId", centreId)
			.param("from", from)
			.param("to", to)
			.query((rs, n) -> new BranchTotal(Branch.valueOf(rs.getString(1)), rs.getInt(2), rs.getInt(3)))
			.list();
		// People come from the Annex 5 head count; before arrival, from the application.
		List<StayTypeTotal> byStayType = jdbc.sql("""
				select stay_type, count(*), sum(people), sum(people * nights)
				from (
				    select b.stay_type,
				           coalesce((select sum(h.men + h.women) from booking_headcount h where h.booking_id = b.id),
				                    b.minors + b.adults) as people,
				           greatest(b.departure - b.arrival, 1) as nights
				    %s
				) stays
				group by stay_type order by stay_type""".formatted(STAYS))
			.param("centreId", centreId)
			.param("from", from)
			.param("to", to)
			.query((rs, n) -> new StayTypeTotal(StayType.valueOf(rs.getString(1)), rs.getInt(2), rs.getInt(3),
					rs.getInt(4)))
			.list();
		return new YearStatistics(year, byStayType.stream().mapToInt(StayTypeTotal::stays).sum(),
				byStayType.stream().mapToInt(StayTypeTotal::people).sum(),
				byStayType.stream().mapToInt(StayTypeTotal::personNights).sum(), byBranch, byStayType);
	}

}
