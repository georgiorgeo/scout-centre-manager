package io.github.georgiorgeo.scoutcentre.booking;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import io.github.georgiorgeo.scoutcentre.booking.BookingService.BookingInput;
import io.github.georgiorgeo.scoutcentre.booking.BookingService.BookingView;
import io.github.georgiorgeo.scoutcentre.booking.BookingService.Decision;
import io.github.georgiorgeo.scoutcentre.booking.BookingService.FeeInput;
import io.github.georgiorgeo.scoutcentre.booking.BookingService.FeeView;
import io.github.georgiorgeo.scoutcentre.booking.BookingService.LoanInput;
import io.github.georgiorgeo.scoutcentre.booking.BookingService.LoanView;
import io.github.georgiorgeo.scoutcentre.booking.BookingService.ParticipantInput;
import io.github.georgiorgeo.scoutcentre.booking.BookingService.ParticipantView;
import io.github.georgiorgeo.scoutcentre.booking.BookingService.PaymentInput;
import io.github.georgiorgeo.scoutcentre.booking.BookingService.PaymentView;
import io.github.georgiorgeo.scoutcentre.booking.BookingService.SeasonInput;
import io.github.georgiorgeo.scoutcentre.booking.BookingService.SeasonView;
import io.github.georgiorgeo.scoutcentre.booking.BookingService.SpaceInput;
import io.github.georgiorgeo.scoutcentre.booking.BookingService.SpaceView;
import io.github.georgiorgeo.scoutcentre.booking.StatisticsService.YearStatistics;
import io.github.georgiorgeo.scoutcentre.security.CentreAccess;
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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/centres/{centreId}")
@PreAuthorize("@access.member(#centreId)")
class BookingController {

	private static final String LEADER = "@access.leader(#centreId)";

	private final BookingService service;

	private final StatisticsService statistics;

	private final CentreAccess access;

	BookingController(BookingService service, StatisticsService statistics, CentreAccess access) {
		this.service = service;
		this.statistics = statistics;
		this.access = access;
	}

	// ---- settings ----

	@GetMapping("/spaces")
	List<SpaceView> spaces(@PathVariable UUID centreId) {
		return service.listSpaces(centreId);
	}

	@PutMapping("/spaces/{id}")
	@PreAuthorize(LEADER)
	SpaceView putSpace(@PathVariable UUID centreId, @PathVariable UUID id, @Valid @RequestBody SpaceInput in) {
		return service.putSpace(centreId, id, in);
	}

	@GetMapping("/fees")
	List<FeeView> fees(@PathVariable UUID centreId) {
		return service.listFees(centreId);
	}

	@PutMapping("/fees/{id}")
	@PreAuthorize(LEADER)
	FeeView putFee(@PathVariable UUID centreId, @PathVariable UUID id, @Valid @RequestBody FeeInput in) {
		return service.putFee(centreId, id, in);
	}

	@GetMapping("/seasons/{year}")
	SeasonView season(@PathVariable UUID centreId, @PathVariable int year) {
		return service.getSeason(centreId, year);
	}

	@PutMapping("/seasons/{year}")
	SeasonView putSeason(@PathVariable UUID centreId, @PathVariable int year, @RequestBody SeasonInput in) {
		return service.putSeason(centreId, year, in);
	}

	// ---- bookings ----

	@GetMapping("/bookings")
	List<BookingView> bookings(@PathVariable UUID centreId, @RequestParam(required = false) Integer year) {
		return service.listBookings(centreId, year != null ? year : LocalDate.now().getYear());
	}

	@GetMapping("/bookings/{id}")
	BookingView booking(@PathVariable UUID centreId, @PathVariable UUID id) {
		return service.getBooking(centreId, id);
	}

	@PutMapping("/bookings/{id}")
	BookingView putBooking(@PathVariable UUID centreId, @PathVariable UUID id, @Valid @RequestBody BookingInput in) {
		return service.putBooking(centreId, id, in);
	}

	@PostMapping("/bookings/{id}/approve")
	@PreAuthorize(LEADER)
	BookingView approve(@PathVariable UUID centreId, @PathVariable UUID id, @RequestBody Decision decision) {
		return service.approve(centreId, id, decision, access.currentUser().getId());
	}

	@PostMapping("/bookings/{id}/reject")
	@PreAuthorize(LEADER)
	BookingView reject(@PathVariable UUID centreId, @PathVariable UUID id, @RequestBody Decision decision) {
		return service.reject(centreId, id, decision, access.currentUser().getId());
	}

	@PostMapping("/bookings/{id}/cancel")
	@PreAuthorize(LEADER)
	BookingView cancel(@PathVariable UUID centreId, @PathVariable UUID id, @RequestBody Decision decision) {
		return service.cancel(centreId, id, decision, access.currentUser().getId());
	}

	@PostMapping("/bookings/{id}/complete")
	BookingView complete(@PathVariable UUID centreId, @PathVariable UUID id) {
		return service.complete(centreId, id);
	}

	@GetMapping("/statistics")
	YearStatistics statistics(@PathVariable UUID centreId, @RequestParam int year) {
		return statistics.forYear(centreId, year);
	}

	// ---- payments and loans ----

	@PutMapping("/bookings/{bookingId}/payments/{id}")
	PaymentView putPayment(@PathVariable UUID centreId, @PathVariable UUID bookingId, @PathVariable UUID id,
			@Valid @RequestBody PaymentInput in) {
		return service.putPayment(centreId, bookingId, id, in);
	}

	@DeleteMapping("/bookings/{bookingId}/payments/{id}")
	@PreAuthorize(LEADER)
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void deletePayment(@PathVariable UUID centreId, @PathVariable UUID bookingId, @PathVariable UUID id) {
		service.deletePayment(centreId, bookingId, id);
	}

	@PutMapping("/bookings/{bookingId}/loans/{id}")
	LoanView putLoan(@PathVariable UUID centreId, @PathVariable UUID bookingId, @PathVariable UUID id,
			@Valid @RequestBody LoanInput in) {
		return service.putLoan(centreId, bookingId, id, in);
	}

	@DeleteMapping("/bookings/{bookingId}/loans/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void deleteLoan(@PathVariable UUID centreId, @PathVariable UUID bookingId, @PathVariable UUID id) {
		service.deleteLoan(centreId, bookingId, id);
	}

	// ---- arrival roster ----

	@GetMapping("/bookings/{bookingId}/participants")
	List<ParticipantView> participants(@PathVariable UUID centreId, @PathVariable UUID bookingId) {
		return service.listParticipants(centreId, bookingId);
	}

	@PutMapping("/bookings/{bookingId}/participants/{id}")
	ParticipantView putParticipant(@PathVariable UUID centreId, @PathVariable UUID bookingId, @PathVariable UUID id,
			@Valid @RequestBody ParticipantInput in) {
		return service.putParticipant(centreId, bookingId, id, in);
	}

	@DeleteMapping("/bookings/{bookingId}/participants/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void deleteParticipant(@PathVariable UUID centreId, @PathVariable UUID bookingId, @PathVariable UUID id) {
		service.deleteParticipant(centreId, bookingId, id);
	}

	@DeleteMapping("/bookings/{bookingId}/participants")
	@PreAuthorize(LEADER)
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void deleteRoster(@PathVariable UUID centreId, @PathVariable UUID bookingId) {
		service.deleteRoster(centreId, bookingId);
	}

}
