package io.github.georgiorgeo.scoutcentre.booking;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import io.github.georgiorgeo.scoutcentre.common.ApiErrors;
import io.github.georgiorgeo.scoutcentre.inventory.InventoryService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class BookingService {

	public record SpaceInput(@NotBlank String name, @NotNull SpaceKind kind, @Min(0) Integer capacity,
			boolean active) {
	}

	public record SpaceView(UUID id, String name, SpaceKind kind, Integer capacity, boolean active) {
	}

	public record FeeInput(@NotBlank String name, @NotNull FeeBasis basis,
			@NotNull @DecimalMin("0") BigDecimal amount, boolean active) {
	}

	public record FeeView(UUID id, String name, FeeBasis basis, BigDecimal amount, boolean active) {
	}

	public record Headcount(@NotNull Branch branch, @Min(0) int men, @Min(0) int women) {
	}

	public record BookingInput(boolean priority, @NotBlank String applicantName, String applicantRole,
			@NotBlank String unitName, String regionalOffice, String purpose, @NotNull StayType stayType,
			@NotNull LocalDate arrival, @NotNull LocalDate departure, @Min(0) int minors, @Min(0) int adults,
			boolean wantsPlateau, boolean wantsDorm, boolean wantsKitchen, boolean wantsTents, String otherMaterial,
			boolean rulesAccepted, @NotBlank String leaderName, String leaderPhone, @Email String leaderEmail,
			@DecimalMin("0") BigDecimal expectedTotal, @NotNull LocalDate requestedOn, LocalDate fireDrillOn,
			@NotNull List<UUID> spaceIds, @NotNull List<@Valid Headcount> headcounts) {
	}

	public record Decision(String approvalNo, String note) {
	}

	public record PaymentInput(@NotNull PaymentKind kind, @NotNull PaymentMethod method,
			@NotNull @DecimalMin(value = "0", inclusive = false) BigDecimal amount, String receiptNo,
			@NotNull LocalDate paidOn, String note) {
	}

	public record PaymentView(UUID id, PaymentKind kind, PaymentMethod method, BigDecimal amount, String receiptNo,
			LocalDate paidOn, String note) {
	}

	public record LoanInput(@NotNull UUID itemId,
			@NotNull @DecimalMin(value = "0", inclusive = false) BigDecimal quantityOut,
			@DecimalMin("0") BigDecimal quantityReturned, @NotNull LocalDate lentOn, LocalDate returnedOn,
			String note) {
	}

	public record LoanView(UUID id, UUID itemId, String itemName, BigDecimal quantityOut,
			BigDecimal quantityReturned, LocalDate lentOn, LocalDate returnedOn, String note) {
	}

	public record ParticipantInput(@NotBlank String fullName, String sepMemberNo, boolean minor,
			String guardianNames, String guardianPhone, LocalDate arrivedOn, LocalDate departedOn) {
	}

	public record ParticipantView(UUID id, String fullName, String sepMemberNo, boolean minor, String guardianNames,
			String guardianPhone, LocalDate arrivedOn, LocalDate departedOn) {
	}

	/** List row and Annex 3/4 data. Detail lists are empty in list responses. */
	public record BookingView(UUID id, BookingStatus status, boolean priority, String applicantName,
			String applicantRole, String unitName, String regionalOffice, String purpose, StayType stayType,
			LocalDate arrival, LocalDate departure, int minors, int adults, boolean wantsPlateau, boolean wantsDorm,
			boolean wantsKitchen, boolean wantsTents, String otherMaterial, boolean rulesAccepted, String leaderName,
			String leaderPhone, String leaderEmail, BigDecimal expectedTotal, BigDecimal depositDue,
			BigDecimal paidTotal, LocalDate requestedOn, Instant decidedAt, String decisionNote, String approvalNo,
			LocalDate fireDrillOn, List<UUID> spaceIds, List<Headcount> headcounts, List<PaymentView> payments,
			List<LoanView> loans) {
	}

	public record SeasonInput(LocalDate policeNotifiedOn, LocalDate evacuationPlanReviewedOn) {
	}

	public record SeasonView(int year, LocalDate policeNotifiedOn, LocalDate evacuationPlanReviewedOn) {
	}

	private static final Set<BookingStatus> EDITABLE = EnumSet.of(BookingStatus.REQUESTED, BookingStatus.APPROVED);

	private final SpaceRepository spaces;

	private final FeeRepository fees;

	private final BookingRepository bookings;

	private final ParticipantRepository participants;

	private final PaymentRepository payments;

	private final LoanRepository loans;

	private final InventoryService inventory;

	private final JdbcClient jdbc;

	BookingService(SpaceRepository spaces, FeeRepository fees, BookingRepository bookings,
			ParticipantRepository participants, PaymentRepository payments, LoanRepository loans,
			InventoryService inventory, JdbcClient jdbc) {
		this.spaces = spaces;
		this.fees = fees;
		this.bookings = bookings;
		this.participants = participants;
		this.payments = payments;
		this.loans = loans;
		this.inventory = inventory;
		this.jdbc = jdbc;
	}

	// ---- settings: spaces, fees, season ----

	@Transactional(readOnly = true)
	public List<SpaceView> listSpaces(UUID centreId) {
		return spaces.findByCentreIdOrderByNameAsc(centreId).stream().map(this::view).toList();
	}

	public SpaceView putSpace(UUID centreId, UUID id, SpaceInput in) {
		Space s = spaces.findById(id).orElseGet(Space::new);
		if (s.id != null && !s.centreId.equals(centreId)) {
			throw ApiErrors.conflict("Id already in use");
		}
		s.id = id;
		s.centreId = centreId;
		s.name = in.name().strip();
		s.kind = in.kind();
		s.capacity = in.capacity();
		s.active = in.active();
		return view(spaces.save(s));
	}

	@Transactional(readOnly = true)
	public List<FeeView> listFees(UUID centreId) {
		return fees.findByCentreIdOrderByNameAsc(centreId).stream().map(this::view).toList();
	}

	public FeeView putFee(UUID centreId, UUID id, FeeInput in) {
		Fee f = fees.findById(id).orElseGet(Fee::new);
		if (f.id != null && !f.centreId.equals(centreId)) {
			throw ApiErrors.conflict("Id already in use");
		}
		f.id = id;
		f.centreId = centreId;
		f.name = in.name().strip();
		f.basis = in.basis();
		f.amount = in.amount();
		f.active = in.active();
		return view(fees.save(f));
	}

	@Transactional(readOnly = true)
	public SeasonView getSeason(UUID centreId, int year) {
		return jdbc
			.sql("select police_notified_on, evacuation_plan_reviewed_on from season_check where centre_id = ? and year = ?")
			.params(centreId, year)
			.query((rs, n) -> new SeasonView(year, rs.getObject(1, LocalDate.class), rs.getObject(2, LocalDate.class)))
			.optional()
			.orElse(new SeasonView(year, null, null));
	}

	public SeasonView putSeason(UUID centreId, int year, SeasonInput in) {
		jdbc.sql("""
				insert into season_check (centre_id, year, police_notified_on, evacuation_plan_reviewed_on)
				values (:centreId, :year, :police, :plan)
				on conflict (centre_id, year) do update
				set police_notified_on = excluded.police_notified_on,
				    evacuation_plan_reviewed_on = excluded.evacuation_plan_reviewed_on""")
			.param("centreId", centreId)
			.param("year", year)
			.param("police", in.policeNotifiedOn())
			.param("plan", in.evacuationPlanReviewedOn())
			.update();
		return new SeasonView(year, in.policeNotifiedOn(), in.evacuationPlanReviewedOn());
	}

	// ---- bookings ----

	@Transactional(readOnly = true)
	public List<BookingView> listBookings(UUID centreId, int year) {
		return bookings.findInPeriod(centreId, LocalDate.of(year, 1, 1), LocalDate.of(year, 12, 31))
			.stream()
			.map(b -> view(b, false))
			.toList();
	}

	@Transactional(readOnly = true)
	public BookingView getBooking(UUID centreId, UUID id) {
		return view(requireBooking(centreId, id), true);
	}

	public BookingView putBooking(UUID centreId, UUID id, BookingInput in) {
		if (in.departure().isBefore(in.arrival())) {
			throw ApiErrors.badRequest("Departure is before arrival");
		}
		Booking b = bookings.findById(id).orElseGet(Booking::new);
		if (b.id == null) {
			b.id = id;
			b.centreId = centreId;
			b.status = BookingStatus.REQUESTED;
		}
		else if (!b.centreId.equals(centreId)) {
			throw ApiErrors.conflict("Id already in use");
		}
		else if (!EDITABLE.contains(b.status)) {
			throw ApiErrors.conflict("Booking is " + b.status + " and can no longer change");
		}
		List<UUID> spaceIds = in.spaceIds().stream().distinct().toList();
		Set<UUID> known = Set.copyOf(spaces.findByCentreIdOrderByNameAsc(centreId).stream().map(s -> s.id).toList());
		if (!known.containsAll(spaceIds)) {
			throw ApiErrors.badRequest("Unknown space");
		}
		b.priority = in.priority();
		b.applicantName = in.applicantName().strip();
		b.applicantRole = in.applicantRole();
		b.unitName = in.unitName().strip();
		b.regionalOffice = in.regionalOffice();
		b.purpose = in.purpose();
		b.stayType = in.stayType();
		b.arrival = in.arrival();
		b.departure = in.departure();
		b.minors = in.minors();
		b.adults = in.adults();
		b.wantsPlateau = in.wantsPlateau();
		b.wantsDorm = in.wantsDorm();
		b.wantsKitchen = in.wantsKitchen();
		b.wantsTents = in.wantsTents();
		b.otherMaterial = in.otherMaterial();
		b.rulesAccepted = in.rulesAccepted();
		b.leaderName = in.leaderName().strip();
		b.leaderPhone = in.leaderPhone();
		b.leaderEmail = in.leaderEmail();
		b.expectedTotal = in.expectedTotal();
		b.requestedOn = in.requestedOn();
		b.fireDrillOn = in.fireDrillOn();
		b.updatedAt = Instant.now();
		bookings.saveAndFlush(b);

		jdbc.sql("delete from booking_space where booking_id = ?").param(id).update();
		for (UUID spaceId : spaceIds) {
			jdbc.sql("insert into booking_space (booking_id, space_id) values (?, ?)").params(id, spaceId).update();
		}
		jdbc.sql("delete from booking_headcount where booking_id = ?").param(id).update();
		for (Headcount h : in.headcounts()) {
			jdbc.sql("insert into booking_headcount (booking_id, branch, men, women) values (?, ?, ?, ?)")
				.params(id, h.branch().name(), h.men(), h.women())
				.update();
		}
		if (b.status == BookingStatus.APPROVED) {
			rejectIfSpacesTaken(b);
		}
		return view(b, true);
	}

	public BookingView approve(UUID centreId, UUID id, Decision decision, UUID userId) {
		Booking b = requireBooking(centreId, id);
		if (b.status != BookingStatus.REQUESTED) {
			throw ApiErrors.conflict("Only a waiting application can be approved");
		}
		rejectIfSpacesTaken(b);
		b.approvalNo = decision.approvalNo();
		return decide(b, BookingStatus.APPROVED, decision.note(), userId);
	}

	public BookingView reject(UUID centreId, UUID id, Decision decision, UUID userId) {
		Booking b = requireBooking(centreId, id);
		if (b.status != BookingStatus.REQUESTED) {
			throw ApiErrors.conflict("Only a waiting application can be rejected");
		}
		return decide(b, BookingStatus.REJECTED, decision.note(), userId);
	}

	public BookingView cancel(UUID centreId, UUID id, Decision decision, UUID userId) {
		Booking b = requireBooking(centreId, id);
		if (!EDITABLE.contains(b.status)) {
			throw ApiErrors.conflict("Booking is already " + b.status);
		}
		return decide(b, BookingStatus.CANCELLED, decision.note(), userId);
	}

	public BookingView complete(UUID centreId, UUID id) {
		Booking b = requireBooking(centreId, id);
		if (b.status != BookingStatus.APPROVED) {
			throw ApiErrors.conflict("Only an approved booking can be completed");
		}
		b.status = BookingStatus.COMPLETED;
		b.updatedAt = Instant.now();
		return view(b, true);
	}

	private BookingView decide(Booking b, BookingStatus status, String note, UUID userId) {
		b.status = status;
		b.decisionNote = note;
		b.decidedAt = Instant.now();
		b.decidedBy = userId;
		b.updatedAt = b.decidedAt;
		return view(b, true);
	}

	/**
	 * Two bookings clash when they share a space on the same night. A group may arrive on
	 * the day another leaves. A day visit counts as one night.
	 */
	private void rejectIfSpacesTaken(Booking b) {
		List<String> clashes = jdbc.sql("""
				select distinct o.unit_name
				from booking o
				join booking_space os on os.booking_id = o.id
				join booking_space mine on mine.space_id = os.space_id and mine.booking_id = :id
				where o.centre_id = :centreId and o.id <> :id and o.status = 'APPROVED'
				  and daterange(o.arrival, greatest(o.departure, o.arrival + 1))
				      && daterange(cast(:arrival as date), greatest(cast(:departure as date), cast(:arrival as date) + 1))""")
			.param("id", b.id)
			.param("centreId", b.centreId)
			.param("arrival", b.arrival)
			.param("departure", b.departure)
			.query(String.class)
			.list();
		if (!clashes.isEmpty()) {
			throw ApiErrors.conflict("Space already booked by: " + String.join(", ", clashes));
		}
	}

	private Booking requireBooking(UUID centreId, UUID id) {
		return bookings.findById(id)
			.filter(b -> b.centreId.equals(centreId))
			.orElseThrow(() -> ApiErrors.notFound("Booking"));
	}

	// ---- payments ----

	public PaymentView putPayment(UUID centreId, UUID bookingId, UUID id, PaymentInput in) {
		requireBooking(centreId, bookingId);
		Payment p = payments.findById(id).orElseGet(Payment::new);
		if (p.id != null && !p.bookingId.equals(bookingId)) {
			throw ApiErrors.conflict("Id already in use");
		}
		p.id = id;
		p.bookingId = bookingId;
		p.kind = in.kind();
		p.method = in.method();
		p.amount = in.amount();
		p.receiptNo = in.receiptNo();
		p.paidOn = in.paidOn();
		p.note = in.note();
		return view(payments.save(p));
	}

	public void deletePayment(UUID centreId, UUID bookingId, UUID id) {
		requireBooking(centreId, bookingId);
		payments.findById(id).filter(p -> p.bookingId.equals(bookingId)).ifPresent(payments::delete);
	}

	// ---- loans ----

	public LoanView putLoan(UUID centreId, UUID bookingId, UUID id, LoanInput in) {
		requireBooking(centreId, bookingId);
		String itemName = inventory.requireItemName(centreId, in.itemId());
		Loan l = loans.findById(id).orElseGet(Loan::new);
		if (l.id != null && !l.bookingId.equals(bookingId)) {
			throw ApiErrors.conflict("Id already in use");
		}
		l.id = id;
		l.bookingId = bookingId;
		l.itemId = in.itemId();
		l.quantityOut = in.quantityOut();
		l.quantityReturned = in.quantityReturned();
		l.lentOn = in.lentOn();
		l.returnedOn = in.returnedOn();
		l.note = in.note();
		return view(loans.save(l), itemName);
	}

	public void deleteLoan(UUID centreId, UUID bookingId, UUID id) {
		requireBooking(centreId, bookingId);
		loans.findById(id).filter(l -> l.bookingId.equals(bookingId)).ifPresent(loans::delete);
	}

	// ---- arrival roster ----

	@Transactional(readOnly = true)
	public List<ParticipantView> listParticipants(UUID centreId, UUID bookingId) {
		requireBooking(centreId, bookingId);
		return participants.findByBookingIdOrderByFullNameAsc(bookingId).stream().map(this::view).toList();
	}

	public ParticipantView putParticipant(UUID centreId, UUID bookingId, UUID id, ParticipantInput in) {
		requireBooking(centreId, bookingId);
		Participant p = participants.findById(id).orElseGet(Participant::new);
		if (p.id != null && !p.bookingId.equals(bookingId)) {
			throw ApiErrors.conflict("Id already in use");
		}
		p.id = id;
		p.bookingId = bookingId;
		p.fullName = in.fullName().strip();
		p.sepMemberNo = in.sepMemberNo();
		p.minor = in.minor();
		p.guardianNames = in.guardianNames();
		p.guardianPhone = in.guardianPhone();
		p.arrivedOn = in.arrivedOn();
		p.departedOn = in.departedOn();
		return view(participants.save(p));
	}

	public void deleteParticipant(UUID centreId, UUID bookingId, UUID id) {
		requireBooking(centreId, bookingId);
		participants.findById(id).filter(p -> p.bookingId.equals(bookingId)).ifPresent(participants::delete);
	}

	/** Erases the whole roster of a booking, for data minimisation after the stay. */
	public void deleteRoster(UUID centreId, UUID bookingId) {
		requireBooking(centreId, bookingId);
		participants.deleteByBookingId(bookingId);
	}

	// ---- mapping ----

	private BookingView view(Booking b, boolean withDetails) {
		List<UUID> spaceIds = jdbc.sql("select space_id from booking_space where booking_id = ?")
			.param(b.id)
			.query(UUID.class)
			.list();
		List<Headcount> headcounts = jdbc
			.sql("select branch, men, women from booking_headcount where booking_id = ? order by branch")
			.param(b.id)
			.query((rs, n) -> new Headcount(Branch.valueOf(rs.getString(1)), rs.getInt(2), rs.getInt(3)))
			.list();
		List<Payment> paid = payments.findByBookingIdOrderByPaidOnAsc(b.id);
		BigDecimal paidTotal = paid.stream()
			.map(p -> p.kind == PaymentKind.REFUND ? p.amount.negate() : p.amount)
			.reduce(BigDecimal.ZERO, BigDecimal::add);
		BigDecimal depositDue = b.expectedTotal == null ? null
				: b.expectedTotal.divide(BigDecimal.valueOf(3), 2, RoundingMode.HALF_UP);
		List<PaymentView> paymentViews = withDetails ? paid.stream().map(this::view).toList() : List.of();
		List<LoanView> loanViews = !withDetails ? List.of()
				: loans.findByBookingIdOrderByLentOnAsc(b.id)
					.stream()
					.map(l -> view(l, inventory.requireItemName(b.centreId, l.itemId)))
					.toList();
		return new BookingView(b.id, b.status, b.priority, b.applicantName, b.applicantRole, b.unitName,
				b.regionalOffice, b.purpose, b.stayType, b.arrival, b.departure, b.minors, b.adults, b.wantsPlateau,
				b.wantsDorm, b.wantsKitchen, b.wantsTents, b.otherMaterial, b.rulesAccepted, b.leaderName,
				b.leaderPhone, b.leaderEmail, b.expectedTotal, depositDue, paidTotal, b.requestedOn, b.decidedAt,
				b.decisionNote, b.approvalNo, b.fireDrillOn, spaceIds, headcounts, paymentViews, loanViews);
	}

	private SpaceView view(Space s) {
		return new SpaceView(s.id, s.name, s.kind, s.capacity, s.active);
	}

	private FeeView view(Fee f) {
		return new FeeView(f.id, f.name, f.basis, f.amount, f.active);
	}

	private PaymentView view(Payment p) {
		return new PaymentView(p.id, p.kind, p.method, p.amount, p.receiptNo, p.paidOn, p.note);
	}

	private LoanView view(Loan l, String itemName) {
		return new LoanView(l.id, l.itemId, itemName, l.quantityOut, l.quantityReturned, l.lentOn, l.returnedOn,
				l.note);
	}

	private ParticipantView view(Participant p) {
		return new ParticipantView(p.id, p.fullName, p.sepMemberNo, p.minor, p.guardianNames, p.guardianPhone,
				p.arrivedOn, p.departedOn);
	}

}
