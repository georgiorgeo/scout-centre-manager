package io.github.georgiorgeo.scoutcentre.inventory;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import io.github.georgiorgeo.scoutcentre.common.ApiErrors;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class InventoryService {

	public record CategoryInput(@NotBlank String name, int sortOrder) {
	}

	public record CategoryView(UUID id, String name, int sortOrder) {
	}

	public record ItemInput(@NotNull UUID categoryId, @NotBlank String name, @NotBlank String unit, String location,
			String notes, boolean lendable, boolean archived) {
	}

	public record ItemView(UUID id, UUID categoryId, String name, String unit, String location, String notes,
			boolean lendable, boolean archived, BigDecimal lastQuantity, String lastCountLabel, Instant updatedAt) {
	}

	/** A piece of an item. {@code copies} is how many identical pieces the row stands for (default 1). */
	public record UnitInput(String label, @NotNull UnitState state, LocalDate serviceDue, LocalDate expiresOn,
			String notes, @Min(1) Integer copies, Integer position, UUID photoId) {
	}

	public record UnitView(UUID id, UUID itemId, String label, UnitState state, LocalDate serviceDue,
			LocalDate expiresOn, String notes, int copies, int position, UUID photoId) {
	}

	/** A picture already shrunk by the phone, as JPEG. */
	public record PhotoInput(@NotNull byte[] fullImage, @NotNull byte[] thumbnail) {
	}

	public record Alert(UnitView unit, String itemName, List<String> reasons) {
	}

	public record CountInput(@NotBlank String label, @NotNull LocalDate startedOn) {
	}

	/** Counts the whole item, or with {@code unitId} one piece of it. */
	public record LineInput(@NotNull UUID itemId, UUID unitId, @NotNull @DecimalMin("0") BigDecimal quantity,
			String note, @NotNull Instant countedAt) {
	}

	public record LineView(UUID id, UUID itemId, UUID unitId, BigDecimal quantity, String note, Instant countedAt,
			UUID countedBy) {
	}

	public record CountView(UUID id, String label, LocalDate startedOn, Instant closedAt, List<LineView> lines) {
	}

	private record LastCount(BigDecimal quantity, String label) {
	}

	private final ItemCategoryRepository categories;

	private final ItemRepository items;

	private final ItemUnitRepository units;

	private final StockCountRepository counts;

	private final CountLineRepository lines;

	private final JdbcClient jdbc;

	InventoryService(ItemCategoryRepository categories, ItemRepository items, ItemUnitRepository units,
			StockCountRepository counts, CountLineRepository lines, JdbcClient jdbc) {
		this.categories = categories;
		this.items = items;
		this.units = units;
		this.counts = counts;
		this.lines = lines;
		this.jdbc = jdbc;
	}

	// ---- categories ----

	@Transactional(readOnly = true)
	public List<CategoryView> listCategories(UUID centreId) {
		return categories.findByCentreIdOrderBySortOrderAscNameAsc(centreId).stream().map(this::view).toList();
	}

	public CategoryView putCategory(UUID centreId, UUID id, CategoryInput in) {
		ItemCategory c = categories.findById(id).orElseGet(ItemCategory::new);
		if (c.id != null && !c.centreId.equals(centreId)) {
			throw ApiErrors.conflict("Id already in use");
		}
		c.id = id;
		c.centreId = centreId;
		c.name = in.name().strip();
		c.sortOrder = in.sortOrder();
		return view(categories.save(c));
	}

	// ---- items ----

	@Transactional(readOnly = true)
	public List<ItemView> listItems(UUID centreId) {
		Map<UUID, LastCount> last = new HashMap<>();
		// The latest count that has the item. Its quantity there is the sum of its lines,
		// one per piece, each the most recently counted one.
		jdbc.sql("""
				with effective as (
				    select distinct on (l.count_id, l.item_id, l.unit_id)
				           l.count_id, l.item_id, l.quantity, l.counted_at
				    from count_line l join stock_count c on c.id = l.count_id
				    where c.centre_id = :centreId
				    order by l.count_id, l.item_id, l.unit_id, l.counted_at desc, l.recorded_at desc),
				per_count as (
				    select e.item_id, c.label, c.started_on, sum(e.quantity) as quantity,
				           max(e.counted_at) as last_at
				    from effective e join stock_count c on c.id = e.count_id
				    group by e.item_id, c.id, c.label, c.started_on)
				select distinct on (item_id) item_id, quantity, label
				from per_count
				order by item_id, started_on desc, last_at desc""")
			.param("centreId", centreId)
			.query((rs, n) -> last.put(rs.getObject("item_id", UUID.class),
					new LastCount(rs.getBigDecimal("quantity"), rs.getString("label"))))
			.list();
		return items.findByCentreIdOrderByNameAsc(centreId).stream().map(i -> view(i, last.get(i.id))).toList();
	}

	public ItemView putItem(UUID centreId, UUID id, ItemInput in) {
		ItemCategory category = categories.findById(in.categoryId())
			.filter(c -> c.centreId.equals(centreId))
			.orElseThrow(() -> ApiErrors.badRequest("Unknown category"));
		Item i = items.findById(id).orElseGet(Item::new);
		if (i.id != null && !i.centreId.equals(centreId)) {
			throw ApiErrors.conflict("Id already in use");
		}
		i.id = id;
		i.centreId = centreId;
		i.categoryId = category.id;
		i.name = in.name().strip();
		i.unit = in.unit().strip();
		i.location = in.location();
		i.notes = in.notes();
		i.lendable = in.lendable();
		if (!in.archived()) {
			i.archivedAt = null;
		}
		else if (i.archivedAt == null) {
			i.archivedAt = Instant.now();
		}
		i.updatedAt = Instant.now();
		return view(items.save(i), null);
	}

	/** For other modules: the item must exist in this centre. */
	@Transactional(readOnly = true)
	public String requireItemName(UUID centreId, UUID itemId) {
		return requireItem(centreId, itemId).name;
	}

	private Item requireItem(UUID centreId, UUID itemId) {
		return items.findById(itemId)
			.filter(i -> i.centreId.equals(centreId))
			.orElseThrow(() -> ApiErrors.notFound("Item"));
	}

	// ---- individually tracked units ----

	@Transactional(readOnly = true)
	public List<UnitView> listUnits(UUID centreId) {
		return units.findByCentre(centreId).stream().map(this::view).toList();
	}

	public UnitView putUnit(UUID centreId, UUID itemId, UUID id, UnitInput in) {
		requireItem(centreId, itemId);
		ItemUnit u = units.findById(id).orElseGet(ItemUnit::new);
		if (u.id != null && !u.itemId.equals(itemId)) {
			throw ApiErrors.conflict("Id already in use");
		}
		if (in.photoId() != null && !photoExists(centreId, in.photoId())) {
			throw ApiErrors.badRequest("Unknown photo");
		}
		UUID oldPhoto = u.photoId;
		u.id = id;
		u.itemId = itemId;
		u.label = in.label() == null || in.label().isBlank() ? null : in.label().strip();
		u.state = in.state();
		u.serviceDue = in.serviceDue();
		u.expiresOn = in.expiresOn();
		u.notes = in.notes();
		u.copies = in.copies() == null ? 1 : in.copies();
		u.position = in.position() == null ? 0 : in.position();
		u.photoId = in.photoId();
		u.updatedAt = Instant.now();
		ItemUnit saved = units.saveAndFlush(u);
		// A replaced photo is no longer shown anywhere.
		if (oldPhoto != null && !oldPhoto.equals(saved.photoId)) {
			deletePhoto(oldPhoto);
		}
		return view(saved);
	}

	public void deleteUnit(UUID centreId, UUID itemId, UUID id) {
		requireItem(centreId, itemId);
		units.findById(id).filter(u -> u.itemId.equals(itemId)).ifPresent(u -> {
			units.delete(u);
			units.flush();
			if (u.photoId != null) {
				deletePhoto(u.photoId);
			}
		});
	}

	// ---- photos ----

	private static final int MAX_FULL_IMAGE = 2 * 1024 * 1024;

	private static final int MAX_THUMBNAIL = 200 * 1024;

	/** Stores a photo. Its id comes from the phone, so sending it again changes nothing. */
	public void putPhoto(UUID centreId, UUID id, PhotoInput in) {
		if (!isJpeg(in.fullImage()) || !isJpeg(in.thumbnail())) {
			throw ApiErrors.badRequest("Photos must be JPEG");
		}
		if (in.fullImage().length > MAX_FULL_IMAGE || in.thumbnail().length > MAX_THUMBNAIL) {
			throw ApiErrors.badRequest("Photo too large");
		}
		UUID owner = jdbc.sql("select centre_id from item_photo where id = :id")
			.param("id", id)
			.query(UUID.class)
			.optional()
			.orElse(null);
		if (owner != null) {
			if (!owner.equals(centreId)) {
				throw ApiErrors.conflict("Id already in use");
			}
			return;
		}
		jdbc.sql("""
				insert into item_photo (id, centre_id, full_image, thumbnail)
				values (:id, :centreId, :full, :thumb)""")
			.param("id", id)
			.param("centreId", centreId)
			.param("full", in.fullImage())
			.param("thumb", in.thumbnail())
			.update();
	}

	/** The photo's bytes, full size or thumbnail. */
	@Transactional(readOnly = true)
	public byte[] photo(UUID centreId, UUID id, boolean thumbnail) {
		return jdbc.sql("select " + (thumbnail ? "thumbnail" : "full_image")
				+ " from item_photo where id = :id and centre_id = :centreId")
			.param("id", id)
			.param("centreId", centreId)
			.query(byte[].class)
			.optional()
			.orElseThrow(() -> ApiErrors.notFound("Photo"));
	}

	private boolean photoExists(UUID centreId, UUID id) {
		return jdbc.sql("select count(*) from item_photo where id = :id and centre_id = :centreId")
			.param("id", id)
			.param("centreId", centreId)
			.query(Long.class)
			.single() > 0;
	}

	/** Removes a photo that no piece shows any more. */
	private void deletePhoto(UUID id) {
		jdbc.sql("""
				delete from item_photo p
				where p.id = :id and not exists (select 1 from item_unit u where u.photo_id = p.id)""")
			.param("id", id)
			.update();
	}

	private static boolean isJpeg(byte[] bytes) {
		return bytes.length > 3 && (bytes[0] & 0xFF) == 0xFF && (bytes[1] & 0xFF) == 0xD8;
	}

	/** Units that are not usable, or whose service or expiry date falls on or before the limit. */
	@Transactional(readOnly = true)
	public List<Alert> alerts(UUID centreId, LocalDate limit) {
		Map<UUID, String> names = new HashMap<>();
		List<Alert> out = new ArrayList<>();
		for (ItemUnit u : units.findNeedingAttention(centreId, limit)) {
			List<String> reasons = new ArrayList<>();
			if (u.state != UnitState.OK) {
				reasons.add(u.state.name());
			}
			if (u.serviceDue != null && !u.serviceDue.isAfter(limit)) {
				reasons.add("SERVICE_DUE");
			}
			if (u.expiresOn != null && !u.expiresOn.isAfter(limit)) {
				reasons.add("EXPIRES");
			}
			String name = names.computeIfAbsent(u.itemId, id -> items.findById(id).orElseThrow().name);
			out.add(new Alert(view(u), name, reasons));
		}
		return out;
	}

	// ---- counts ----

	@Transactional(readOnly = true)
	public List<CountView> listCounts(UUID centreId) {
		return counts.findByCentreIdOrderByStartedOnDesc(centreId).stream().map(c -> view(c, List.of())).toList();
	}

	@Transactional(readOnly = true)
	public CountView getCount(UUID centreId, UUID id) {
		StockCount c = requireCount(centreId, id);
		return view(c, lines.findEffective(id).stream().map(this::view).toList());
	}

	public CountView putCount(UUID centreId, UUID id, CountInput in) {
		StockCount c = counts.findById(id).orElseGet(StockCount::new);
		if (c.id != null && !c.centreId.equals(centreId)) {
			throw ApiErrors.conflict("Id already in use");
		}
		c.id = id;
		c.centreId = centreId;
		c.label = in.label().strip();
		c.startedOn = in.startedOn();
		return view(counts.save(c), List.of());
	}

	public CountView setClosed(UUID centreId, UUID id, boolean closed) {
		StockCount c = requireCount(centreId, id);
		if (closed && c.closedAt == null) {
			c.closedAt = Instant.now();
		}
		else if (!closed) {
			c.closedAt = null;
		}
		return view(c, List.of());
	}

	/** Adds a count line. Sending the same line id again changes nothing. */
	public LineView putLine(UUID centreId, UUID countId, UUID lineId, LineInput in, UUID userId) {
		StockCount c = requireCount(centreId, countId);
		CountLine existing = lines.findById(lineId).orElse(null);
		if (existing != null) {
			if (!existing.countId.equals(countId)) {
				throw ApiErrors.conflict("Id already in use");
			}
			return view(existing);
		}
		if (c.closedAt != null) {
			throw ApiErrors.conflict("Count is closed");
		}
		requireItem(centreId, in.itemId());
		if (in.unitId() != null && units.findById(in.unitId()).filter(u -> u.itemId.equals(in.itemId())).isEmpty()) {
			throw ApiErrors.badRequest("Unknown piece");
		}
		CountLine l = new CountLine();
		l.id = lineId;
		l.countId = countId;
		l.itemId = in.itemId();
		l.unitId = in.unitId();
		l.quantity = in.quantity();
		l.note = in.note();
		l.countedBy = userId;
		l.countedAt = in.countedAt();
		l.recordedAt = Instant.now();
		return view(lines.save(l));
	}

	private StockCount requireCount(UUID centreId, UUID id) {
		return counts.findById(id)
			.filter(c -> c.centreId.equals(centreId))
			.orElseThrow(() -> ApiErrors.notFound("Count"));
	}

	// ---- mapping ----

	private CategoryView view(ItemCategory c) {
		return new CategoryView(c.id, c.name, c.sortOrder);
	}

	private ItemView view(Item i, LastCount last) {
		return new ItemView(i.id, i.categoryId, i.name, i.unit, i.location, i.notes, i.lendable,
				i.archivedAt != null, last == null ? null : last.quantity(), last == null ? null : last.label(),
				i.updatedAt);
	}

	private UnitView view(ItemUnit u) {
		return new UnitView(u.id, u.itemId, u.label, u.state, u.serviceDue, u.expiresOn, u.notes, u.copies,
				u.position, u.photoId);
	}

	private CountView view(StockCount c, List<LineView> lineViews) {
		return new CountView(c.id, c.label, c.startedOn, c.closedAt, lineViews);
	}

	private LineView view(CountLine l) {
		return new LineView(l.id, l.itemId, l.unitId, l.quantity, l.note, l.countedAt, l.countedBy);
	}

}
