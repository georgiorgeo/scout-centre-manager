package io.github.georgiorgeo.scoutcentre.finance;

import java.util.List;
import java.util.UUID;

import io.github.georgiorgeo.scoutcentre.finance.FinanceService.LineInput;
import io.github.georgiorgeo.scoutcentre.finance.FinanceService.LineView;
import io.github.georgiorgeo.scoutcentre.finance.FinanceService.PlanInput;
import io.github.georgiorgeo.scoutcentre.finance.FinanceService.PlanSummary;
import io.github.georgiorgeo.scoutcentre.finance.FinanceService.PlanView;
import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/centres/{centreId}/plans")
@PreAuthorize("@access.member(#centreId)")
class FinanceController {

	private static final String LEADER = "@access.leader(#centreId)";

	private final FinanceService finance;

	FinanceController(FinanceService finance) {
		this.finance = finance;
	}

	@GetMapping
	List<PlanSummary> plans(@PathVariable UUID centreId) {
		return finance.listPlans(centreId);
	}

	@GetMapping("/{year}")
	PlanView plan(@PathVariable UUID centreId, @PathVariable int year) {
		return finance.getPlan(centreId, year);
	}

	@PutMapping("/{year}")
	PlanView putPlan(@PathVariable UUID centreId, @PathVariable int year, @RequestBody PlanInput in) {
		return finance.putPlan(centreId, year, in);
	}

	@PostMapping("/{year}/approve")
	@PreAuthorize(LEADER)
	PlanView approve(@PathVariable UUID centreId, @PathVariable int year) {
		return finance.setApproved(centreId, year, true);
	}

	@PostMapping("/{year}/reopen")
	@PreAuthorize(LEADER)
	PlanView reopen(@PathVariable UUID centreId, @PathVariable int year) {
		return finance.setApproved(centreId, year, false);
	}

	@PutMapping("/{year}/lines/{id}")
	LineView putLine(@PathVariable UUID centreId, @PathVariable int year, @PathVariable UUID id,
			@Valid @RequestBody LineInput in) {
		return finance.putLine(centreId, year, id, in);
	}

	@DeleteMapping("/{year}/lines/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void deleteLine(@PathVariable UUID centreId, @PathVariable int year, @PathVariable UUID id) {
		finance.deleteLine(centreId, year, id);
	}

}
