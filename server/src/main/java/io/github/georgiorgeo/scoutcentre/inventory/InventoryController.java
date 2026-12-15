package io.github.georgiorgeo.scoutcentre.inventory;

import java.time.Duration;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import io.github.georgiorgeo.scoutcentre.inventory.InventoryService.Alert;
import io.github.georgiorgeo.scoutcentre.inventory.InventoryService.CategoryInput;
import io.github.georgiorgeo.scoutcentre.inventory.InventoryService.CategoryView;
import io.github.georgiorgeo.scoutcentre.inventory.InventoryService.CountInput;
import io.github.georgiorgeo.scoutcentre.inventory.InventoryService.CountView;
import io.github.georgiorgeo.scoutcentre.inventory.InventoryService.ItemInput;
import io.github.georgiorgeo.scoutcentre.inventory.InventoryService.ItemView;
import io.github.georgiorgeo.scoutcentre.inventory.InventoryService.LineInput;
import io.github.georgiorgeo.scoutcentre.inventory.InventoryService.LineView;
import io.github.georgiorgeo.scoutcentre.inventory.InventoryService.PhotoInput;
import io.github.georgiorgeo.scoutcentre.inventory.InventoryService.UnitInput;
import io.github.georgiorgeo.scoutcentre.inventory.InventoryService.UnitView;
import io.github.georgiorgeo.scoutcentre.security.CentreAccess;
import jakarta.validation.Valid;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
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
@RequestMapping("/api/centres/{centreId}/inventory")
@PreAuthorize("@access.member(#centreId)")
class InventoryController {

	private final InventoryService inventory;

	private final CentreAccess access;

	InventoryController(InventoryService inventory, CentreAccess access) {
		this.inventory = inventory;
		this.access = access;
	}

	@GetMapping("/categories")
	List<CategoryView> categories(@PathVariable UUID centreId) {
		return inventory.listCategories(centreId);
	}

	@PutMapping("/categories/{id}")
	CategoryView putCategory(@PathVariable UUID centreId, @PathVariable UUID id,
			@Valid @RequestBody CategoryInput in) {
		return inventory.putCategory(centreId, id, in);
	}

	@GetMapping("/items")
	List<ItemView> items(@PathVariable UUID centreId) {
		return inventory.listItems(centreId);
	}

	@PutMapping("/items/{id}")
	ItemView putItem(@PathVariable UUID centreId, @PathVariable UUID id, @Valid @RequestBody ItemInput in) {
		return inventory.putItem(centreId, id, in);
	}

	@GetMapping("/units")
	List<UnitView> units(@PathVariable UUID centreId) {
		return inventory.listUnits(centreId);
	}

	@PutMapping("/items/{itemId}/units/{id}")
	UnitView putUnit(@PathVariable UUID centreId, @PathVariable UUID itemId, @PathVariable UUID id,
			@Valid @RequestBody UnitInput in) {
		return inventory.putUnit(centreId, itemId, id, in);
	}

	@DeleteMapping("/items/{itemId}/units/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void deleteUnit(@PathVariable UUID centreId, @PathVariable UUID itemId, @PathVariable UUID id) {
		inventory.deleteUnit(centreId, itemId, id);
	}

	@PutMapping("/photos/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void putPhoto(@PathVariable UUID centreId, @PathVariable UUID id, @Valid @RequestBody PhotoInput in) {
		inventory.putPhoto(centreId, id, in);
	}

	@GetMapping("/photos/{id}")
	ResponseEntity<byte[]> photo(@PathVariable UUID centreId, @PathVariable UUID id) {
		return jpeg(inventory.photo(centreId, id, false));
	}

	@GetMapping("/photos/{id}/thumbnail")
	ResponseEntity<byte[]> thumbnail(@PathVariable UUID centreId, @PathVariable UUID id) {
		return jpeg(inventory.photo(centreId, id, true));
	}

	/** A photo never changes once stored (a new picture gets a new id), so browsers may keep it. */
	private static ResponseEntity<byte[]> jpeg(byte[] bytes) {
		return ResponseEntity.ok()
			.contentType(MediaType.IMAGE_JPEG)
			.cacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePrivate().immutable())
			.body(bytes);
	}

	@GetMapping("/alerts")
	List<Alert> alerts(@PathVariable UUID centreId, @RequestParam(defaultValue = "60") int withinDays) {
		return inventory.alerts(centreId, LocalDate.now().plusDays(withinDays));
	}

	@GetMapping("/counts")
	List<CountView> counts(@PathVariable UUID centreId) {
		return inventory.listCounts(centreId);
	}

	@GetMapping("/counts/{id}")
	CountView count(@PathVariable UUID centreId, @PathVariable UUID id) {
		return inventory.getCount(centreId, id);
	}

	@PutMapping("/counts/{id}")
	CountView putCount(@PathVariable UUID centreId, @PathVariable UUID id, @Valid @RequestBody CountInput in) {
		return inventory.putCount(centreId, id, in);
	}

	@PostMapping("/counts/{id}/close")
	CountView close(@PathVariable UUID centreId, @PathVariable UUID id) {
		return inventory.setClosed(centreId, id, true);
	}

	@PostMapping("/counts/{id}/reopen")
	@PreAuthorize("@access.leader(#centreId)")
	CountView reopen(@PathVariable UUID centreId, @PathVariable UUID id) {
		return inventory.setClosed(centreId, id, false);
	}

	@PutMapping("/counts/{countId}/lines/{id}")
	LineView putLine(@PathVariable UUID centreId, @PathVariable UUID countId, @PathVariable UUID id,
			@Valid @RequestBody LineInput in) {
		return inventory.putLine(centreId, countId, id, in, access.currentUser().getId());
	}

}
