package io.github.georgiorgeo.scoutcentre.finance;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;

import org.springframework.data.jpa.repository.JpaRepository;

enum PlanStatus {

	DRAFT, APPROVED

}

enum LineKind {

	INCOME, EXPENSE

}

enum LineCategory {

	BOOKINGS, GRANT, MAINTENANCE, EQUIPMENT, OPERATING, OTHER

}

@Entity
class FinancialPlan {

	@Id
	UUID id;

	UUID centreId;

	int year;

	@Enumerated(EnumType.STRING)
	PlanStatus status;

	String notes;

	Instant approvedAt;

}

@Entity
class PlanLine {

	@Id
	UUID id;

	UUID planId;

	@Enumerated(EnumType.STRING)
	LineKind kind;

	@Enumerated(EnumType.STRING)
	LineCategory category;

	String description;

	BigDecimal planned;

	BigDecimal actual;

	int sortOrder;

}

interface FinancialPlanRepository extends JpaRepository<FinancialPlan, UUID> {

	Optional<FinancialPlan> findByCentreIdAndYear(UUID centreId, int year);

	List<FinancialPlan> findByCentreIdOrderByYearDesc(UUID centreId);

}

interface PlanLineRepository extends JpaRepository<PlanLine, UUID> {

	List<PlanLine> findByPlanIdOrderByKindAscSortOrderAscDescriptionAsc(UUID planId);

}
