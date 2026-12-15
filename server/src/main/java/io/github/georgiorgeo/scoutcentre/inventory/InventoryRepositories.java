package io.github.georgiorgeo.scoutcentre.inventory;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface ItemCategoryRepository extends JpaRepository<ItemCategory, UUID> {

	List<ItemCategory> findByCentreIdOrderBySortOrderAscNameAsc(UUID centreId);

}

interface ItemRepository extends JpaRepository<Item, UUID> {

	List<Item> findByCentreIdOrderByNameAsc(UUID centreId);

}

interface ItemUnitRepository extends JpaRepository<ItemUnit, UUID> {

	@Query("""
			select u from ItemUnit u, Item i
			where u.itemId = i.id and i.centreId = :centreId
			order by i.name, u.position, u.label""")
	List<ItemUnit> findByCentre(UUID centreId);

	@Query("""
			select u from ItemUnit u, Item i
			where u.itemId = i.id and i.centreId = :centreId and i.archivedAt is null
			  and (u.state <> io.github.georgiorgeo.scoutcentre.inventory.UnitState.OK
			       or u.serviceDue <= :limit or u.expiresOn <= :limit)
			order by i.name, u.label""")
	List<ItemUnit> findNeedingAttention(UUID centreId, LocalDate limit);

}

interface StockCountRepository extends JpaRepository<StockCount, UUID> {

	List<StockCount> findByCentreIdOrderByStartedOnDesc(UUID centreId);

}

interface CountLineRepository extends JpaRepository<CountLine, UUID> {

	/** One line per item, or per piece of an item: the most recently counted one. */
	@Query(value = """
			select distinct on (item_id, unit_id) * from count_line
			where count_id = :countId
			order by item_id, unit_id, counted_at desc, recorded_at desc""", nativeQuery = true)
	List<CountLine> findEffective(UUID countId);

}
