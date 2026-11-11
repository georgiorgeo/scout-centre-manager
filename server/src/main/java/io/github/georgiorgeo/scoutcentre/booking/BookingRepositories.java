package io.github.georgiorgeo.scoutcentre.booking;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface SpaceRepository extends JpaRepository<Space, UUID> {

	List<Space> findByCentreIdOrderByNameAsc(UUID centreId);

}

interface FeeRepository extends JpaRepository<Fee, UUID> {

	List<Fee> findByCentreIdOrderByNameAsc(UUID centreId);

}

interface BookingRepository extends JpaRepository<Booking, UUID> {

	/** Waiting applications first by priority, then first come, first served (T19 §2.5). */
	@Query("""
			select b from Booking b
			where b.centreId = :centreId and b.arrival between :from and :to
			order by b.arrival, b.priority desc, b.requestedOn""")
	List<Booking> findInPeriod(UUID centreId, LocalDate from, LocalDate to);

}

interface ParticipantRepository extends JpaRepository<Participant, UUID> {

	List<Participant> findByBookingIdOrderByFullNameAsc(UUID bookingId);

	void deleteByBookingId(UUID bookingId);

	@Modifying
	@Query("""
			delete from Participant p
			where p.bookingId in (select b.id from Booking b where b.departure < :cutoff)""")
	int deleteForDeparturesBefore(LocalDate cutoff);

}

interface PaymentRepository extends JpaRepository<Payment, UUID> {

	List<Payment> findByBookingIdOrderByPaidOnAsc(UUID bookingId);

}

interface LoanRepository extends JpaRepository<Loan, UUID> {

	List<Loan> findByBookingIdOrderByLentOnAsc(UUID bookingId);

}
