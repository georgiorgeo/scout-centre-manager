package io.github.georgiorgeo.scoutcentre.finance;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.function.Function;

import io.github.georgiorgeo.scoutcentre.common.ApiErrors;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class FinanceService {

	public record PlanInput(String notes) {
	}

	public record LineInput(@NotNull LineKind kind, @NotNull LineCategory category, @NotBlank String description,
			@NotNull @DecimalMin("0") BigDecimal planned, @DecimalMin("0") BigDecimal actual, int sortOrder) {
	}

	public record LineView(UUID id, LineKind kind, LineCategory category, String description, BigDecimal planned,
			BigDecimal actual, int sortOrder) {
	}

	/**
	 * A year's plan. recordedBookingIncome is what the bookings module shows as received
	 * in that year, to compare against the planned booking income.
	 */
	public record PlanView(int year, PlanStatus status, String notes, Instant approvedAt, BigDecimal plannedIncome,
			BigDecimal plannedExpense, BigDecimal actualIncome, BigDecimal actualExpense,
			BigDecimal recordedBookingIncome, List<LineView> lines) {
	}

	public record PlanSummary(int year, PlanStatus status) {
	}

	private final FinancialPlanRepository plans;

	private final PlanLineRepository lines;

	private final JdbcClient jdbc;

	FinanceService(FinancialPlanRepository plans, PlanLineRepository lines, JdbcClient jdbc) {
		this.plans = plans;
		this.lines = lines;
		this.jdbc = jdbc;
	}

	@Transactional(readOnly = true)
	public List<PlanSummary> listPlans(UUID centreId) {
		return plans.findByCentreIdOrderByYearDesc(centreId)
			.stream()
			.map(p -> new PlanSummary(p.year, p.status))
			.toList();
	}

	@Transactional(readOnly = true)
	public PlanView getPlan(UUID centreId, int year) {
		return view(requirePlan(centreId, year));
	}

	/** Creates the year's plan as a draft, or updates its notes. */
	public PlanView putPlan(UUID centreId, int year, PlanInput in) {
		FinancialPlan p = plans.findByCentreIdAndYear(centreId, year).orElseGet(() -> {
			FinancialPlan created = new FinancialPlan();
			created.id = UUID.randomUUID();
			created.centreId = centreId;
			created.year = year;
			created.status = PlanStatus.DRAFT;
			return created;
		});
		p.notes = in.notes();
		return view(plans.save(p));
	}

	public PlanView setApproved(UUID centreId, int year, boolean approved) {
		FinancialPlan p = requirePlan(centreId, year);
		p.status = approved ? PlanStatus.APPROVED : PlanStatus.DRAFT;
		p.approvedAt = approved ? Instant.now() : null;
		return view(p);
	}

	/** After approval the planned figures are frozen; only actual amounts may change. */
	public LineView putLine(UUID centreId, int year, UUID id, LineInput in) {
		FinancialPlan p = requirePlan(centreId, year);
		PlanLine l = lines.findById(id).orElse(null);
		if (l != null && !l.planId.equals(p.id)) {
			throw ApiErrors.conflict("Id already in use");
		}
		if (p.status == PlanStatus.APPROVED) {
			boolean sameBudget = l != null && l.kind == in.kind() && l.category == in.category()
					&& l.planned.compareTo(in.planned()) == 0;
			if (!sameBudget) {
				throw ApiErrors.conflict("Plan is approved; reopen it to change planned amounts");
			}
		}
		if (l == null) {
			l = new PlanLine();
			l.id = id;
			l.planId = p.id;
		}
		l.kind = in.kind();
		l.category = in.category();
		l.description = in.description().strip();
		l.planned = in.planned();
		l.actual = in.actual();
		l.sortOrder = in.sortOrder();
		return view(lines.save(l));
	}

	public void deleteLine(UUID centreId, int year, UUID id) {
		FinancialPlan p = requirePlan(centreId, year);
		if (p.status == PlanStatus.APPROVED) {
			throw ApiErrors.conflict("Plan is approved; reopen it to remove lines");
		}
		lines.findById(id).filter(l -> l.planId.equals(p.id)).ifPresent(lines::delete);
	}

	private FinancialPlan requirePlan(UUID centreId, int year) {
		return plans.findByCentreIdAndYear(centreId, year).orElseThrow(() -> ApiErrors.notFound("Plan"));
	}

	private PlanView view(FinancialPlan p) {
		List<PlanLine> all = lines.findByPlanIdOrderByKindAscSortOrderAscDescriptionAsc(p.id);
		BigDecimal received = jdbc.sql("""
				select coalesce(sum(case when p.kind = 'REFUND' then -p.amount else p.amount end), 0)
				from payment p join booking b on b.id = p.booking_id
				where b.centre_id = :centreId and p.paid_on between :from and :to""")
			.param("centreId", p.centreId)
			.param("from", LocalDate.of(p.year, 1, 1))
			.param("to", LocalDate.of(p.year, 12, 31))
			.query(BigDecimal.class)
			.single();
		return new PlanView(p.year, p.status, p.notes, p.approvedAt, sum(all, LineKind.INCOME, l -> l.planned),
				sum(all, LineKind.EXPENSE, l -> l.planned), sum(all, LineKind.INCOME, l -> l.actual),
				sum(all, LineKind.EXPENSE, l -> l.actual), received, all.stream().map(this::view).toList());
	}

	private static BigDecimal sum(List<PlanLine> all, LineKind kind, Function<PlanLine, BigDecimal> amount) {
		return all.stream()
			.filter(l -> l.kind == kind)
			.map(amount)
			.filter(a -> a != null)
			.reduce(BigDecimal.ZERO, BigDecimal::add);
	}

	private LineView view(PlanLine l) {
		return new LineView(l.id, l.kind, l.category, l.description, l.planned, l.actual, l.sortOrder);
	}

}
