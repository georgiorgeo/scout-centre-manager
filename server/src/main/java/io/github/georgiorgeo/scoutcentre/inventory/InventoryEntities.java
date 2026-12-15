package io.github.georgiorgeo.scoutcentre.inventory;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;

/*
 * Inventory tables as plain entities. Ids are chosen by the device that creates the
 * row, so the same upload can be repeated safely after a lost connection.
 */

@Entity
class ItemCategory {

	@Id
	UUID id;

	UUID centreId;

	String name;

	int sortOrder;

}

@Entity
class Item {

	@Id
	UUID id;

	UUID centreId;

	UUID categoryId;

	String name;

	String unit;

	String location;

	String notes;

	boolean lendable;

	Instant archivedAt;

	Instant updatedAt;

}

enum UnitState {

	OK, EMPTY, BROKEN, MISSING

}

@Entity
class ItemUnit {

	@Id
	UUID id;

	UUID itemId;

	String label;

	@Enumerated(EnumType.STRING)
	UnitState state;

	LocalDate serviceDue;

	LocalDate expiresOn;

	String notes;

	int copies;

	int position;

	UUID photoId;

	Instant updatedAt;

}

@Entity
class StockCount {

	@Id
	UUID id;

	UUID centreId;

	String label;

	LocalDate startedOn;

	Instant closedAt;

}

@Entity
class CountLine {

	@Id
	UUID id;

	UUID countId;

	UUID itemId;

	UUID unitId;

	BigDecimal quantity;

	String note;

	UUID countedBy;

	Instant countedAt;

	Instant recordedAt;

}
