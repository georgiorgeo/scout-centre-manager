package io.github.georgiorgeo.scoutcentre.booking;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;

enum SpaceKind {

	PLATEAU, DORM, KITCHEN, HYGIENE, BUILDING, OTHER

}

enum FeeBasis {

	PER_PERSON_NIGHT, PER_NIGHT, PER_DAY, FLAT

}

enum BookingStatus {

	REQUESTED, APPROVED, REJECTED, CANCELLED, COMPLETED

}

/** T19 Annex 5: Καταφύγιο, Ξενώνας, Ύπαιθρο. */
enum StayType {

	REFUGE, HOSTEL, OUTDOOR

}

/** T19 Annex 5: Ενήλικα Στελέχη, Ανιχνευτές, Πρόσκοποι, Λυκόπουλα, ΕΚΣ, Λοιποί. */
enum Branch {

	ADULT_LEADERS, VENTURERS, SCOUTS, CUBS, EKS, OTHER

}

enum PaymentKind {

	DEPOSIT, BALANCE, DAMAGE, REFUND

}

enum PaymentMethod {

	EBANKING, CASH

}

@Entity
class Space {

	@Id
	UUID id;

	UUID centreId;

	String name;

	@Enumerated(EnumType.STRING)
	SpaceKind kind;

	Integer capacity;

	boolean active;

}

@Entity
class Fee {

	@Id
	UUID id;

	UUID centreId;

	String name;

	@Enumerated(EnumType.STRING)
	FeeBasis basis;

	BigDecimal amount;

	boolean active;

}

@Entity
class Booking {

	@Id
	UUID id;

	UUID centreId;

	@Enumerated(EnumType.STRING)
	BookingStatus status;

	boolean priority;

	String applicantName;

	String applicantRole;

	String unitName;

	String regionalOffice;

	String purpose;

	@Enumerated(EnumType.STRING)
	StayType stayType;

	LocalDate arrival;

	LocalDate departure;

	int minors;

	int adults;

	boolean wantsPlateau;

	boolean wantsDorm;

	boolean wantsKitchen;

	boolean wantsTents;

	String otherMaterial;

	boolean rulesAccepted;

	String leaderName;

	String leaderPhone;

	String leaderEmail;

	BigDecimal expectedTotal;

	LocalDate requestedOn;

	Instant decidedAt;

	UUID decidedBy;

	String decisionNote;

	String approvalNo;

	LocalDate fireDrillOn;

	Instant updatedAt;

}

@Entity
class Participant {

	@Id
	UUID id;

	UUID bookingId;

	String fullName;

	String sepMemberNo;

	boolean minor;

	String guardianNames;

	String guardianPhone;

	LocalDate arrivedOn;

	LocalDate departedOn;

}

@Entity
class Payment {

	@Id
	UUID id;

	UUID bookingId;

	@Enumerated(EnumType.STRING)
	PaymentKind kind;

	@Enumerated(EnumType.STRING)
	PaymentMethod method;

	BigDecimal amount;

	String receiptNo;

	LocalDate paidOn;

	String note;

}

@Entity
class Loan {

	@Id
	UUID id;

	UUID bookingId;

	UUID itemId;

	BigDecimal quantityOut;

	BigDecimal quantityReturned;

	LocalDate lentOn;

	LocalDate returnedOn;

	String note;

}
