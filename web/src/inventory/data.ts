// Inventory lists and changes. Everything here works without signal: see offline.ts.

import { newId } from '../api'
import { el } from '../el'
import { change, remove, upsert, useList } from '../offline'
import type { Category, Count, CountLine, Item, Unit } from '../types'

export const urls = (base: string) => ({
  categories: `${base}/inventory/categories`,
  items: `${base}/inventory/items`,
  units: `${base}/inventory/units`,
  counts: `${base}/inventory/counts`,
  count: (id: string) => `${base}/inventory/counts/${id}`,
})

export function useInventory(base: string) {
  const u = urls(base)
  const categories = useList<Category[]>(u.categories)
  const items = useList<Item[]>(u.items)
  const units = useList<Unit[]>(u.units)
  return {
    categories: categories.data,
    items: items.data,
    units: units.data,
    loading: categories.loading || items.loading || units.loading,
    error: categories.error || items.error || units.error,
  }
}

export function saveCategory(base: string, category: Category) {
  const u = urls(base)
  return change('PUT', `${u.categories}/${category.id}`, { name: category.name, sortOrder: category.sortOrder }, [
    { list: u.categories, apply: upsert(category) },
  ])
}

export function saveItem(base: string, item: Item) {
  const u = urls(base)
  const body = {
    categoryId: item.categoryId,
    name: item.name,
    unit: item.unit,
    location: item.location,
    notes: item.notes,
    lendable: item.lendable,
    archived: item.archived,
  }
  return change('PUT', `${u.items}/${item.id}`, body, [{ list: u.items, apply: upsert(item) }])
}

export function saveUnit(base: string, unit: Unit) {
  const u = urls(base)
  const body = {
    label: unit.label,
    state: unit.state,
    serviceDue: unit.serviceDue,
    expiresOn: unit.expiresOn,
    notes: unit.notes,
    copies: unit.copies,
    position: unit.position,
    photoId: unit.photoId,
  }
  return change('PUT', `${u.items}/${unit.itemId}/units/${unit.id}`, body, [{ list: u.units, apply: upsert(unit) }])
}

export function deleteUnit(base: string, unit: Unit) {
  const u = urls(base)
  return change('DELETE', `${u.items}/${unit.itemId}/units/${unit.id}`, undefined, [
    { list: u.units, apply: remove(unit.id) },
  ])
}

export function saveCount(base: string, count: Count) {
  const u = urls(base)
  const summary = { ...count, lines: [] }
  return change('PUT', u.count(count.id), { label: count.label, startedOn: count.startedOn }, [
    { list: u.counts, apply: upsert(summary) },
    { list: u.count(count.id), apply: (old: Count | undefined) => ({ ...count, lines: old?.lines ?? count.lines }) },
  ])
}

export function setCountClosed(base: string, count: Count, closed: boolean) {
  const u = urls(base)
  const closedAt = closed ? new Date().toISOString() : null
  return change('POST', `${u.count(count.id)}/${closed ? 'close' : 'reopen'}`, {}, [
    { list: u.counts, apply: (old: Count[] | undefined) => (old ?? []).map((c) => (c.id === count.id ? { ...c, closedAt } : c)) },
    { list: u.count(count.id), apply: (old: Count | undefined) => ({ ...(old ?? count), closedAt }) },
  ])
}

/**
 * Records what was counted for one item, or for one piece of it (unitId). A later line
 * for the same item and piece replaces the earlier one; the item's total is the sum.
 */
export function recordLine(
  base: string,
  count: Count,
  item: Item,
  unitId: string | null,
  quantity: number,
  note: string | null,
) {
  const u = urls(base)
  const line: CountLine = { id: newId(), itemId: item.id, unitId, quantity, note, countedAt: new Date().toISOString() }
  const body = { itemId: line.itemId, unitId, quantity, note, countedAt: line.countedAt }
  let total = quantity
  return change('PUT', `${u.count(count.id)}/lines/${line.id}`, body, [
    {
      list: u.count(count.id),
      apply: (old: Count | undefined) => {
        const current = old ?? count
        const lines = [...current.lines.filter((l) => !(l.itemId === item.id && (l.unitId ?? null) === unitId)), line]
        total = lines.filter((l) => l.itemId === item.id).reduce((sum, l) => sum + l.quantity, 0)
        return { ...current, lines }
      },
    },
    {
      list: u.items,
      apply: (old: Item[] | undefined) =>
        (old ?? []).map((i) => (i.id === item.id ? { ...i, lastQuantity: total, lastCountLabel: count.label } : i)),
    },
  ])
}

/** An item's pieces in their order. */
export function piecesOf(units: Unit[] | undefined, itemId: string): Unit[] {
  return (units ?? []).filter((u) => u.itemId === itemId).sort((a, b) => a.position - b.position)
}

/**
 * How many pieces the last count found beyond those with a row: each is an empty
 * photo slot until it gets its own row or is folded into an identical one.
 */
export function placeholderCount(item: Item, pieces: Unit[]): number {
  const known = pieces.reduce((sum, p) => sum + p.copies, 0)
  return Math.max(0, Math.floor(item.lastQuantity ?? 0) - known)
}

/** The piece's description, or its number in the item's list. */
export function pieceName(piece: Unit, pieces: Unit[]): string {
  return piece.label || el.item.pieceName(pieces.indexOf(piece) + 1)
}

export interface Attention {
  unit: Unit
  item: Item
  reasons: { kind: 'EMPTY' | 'BROKEN' | 'MISSING' | 'SERVICE_DUE' | 'SERVICE_LATE' | 'EXPIRES' | 'EXPIRED'; date?: string }[]
}

/** Units that are unusable, or whose service or expiry date is within the next 60 days. */
export function needingAttention(items: Item[], units: Unit[], todayIso: string): Attention[] {
  const limit = new Date(todayIso)
  limit.setDate(limit.getDate() + 60)
  const limitIso = limit.toISOString().slice(0, 10)
  const byId = new Map(items.map((i) => [i.id, i]))
  const out: Attention[] = []
  for (const unit of units) {
    const item = byId.get(unit.itemId)
    if (!item || item.archived) continue
    const reasons: Attention['reasons'] = []
    if (unit.state !== 'OK') reasons.push({ kind: unit.state })
    if (unit.serviceDue && unit.serviceDue <= limitIso) {
      reasons.push({ kind: unit.serviceDue < todayIso ? 'SERVICE_LATE' : 'SERVICE_DUE', date: unit.serviceDue })
    }
    if (unit.expiresOn && unit.expiresOn <= limitIso) {
      reasons.push({ kind: unit.expiresOn < todayIso ? 'EXPIRED' : 'EXPIRES', date: unit.expiresOn })
    }
    if (reasons.length) out.push({ unit, item, reasons })
  }
  return out
}

/** Items in category order, the way the paper inventory is laid out. */
export function groupByCategory(categories: Category[], items: Item[]) {
  const sorted = [...categories].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'el'))
  return sorted
    .map((category) => ({
      category,
      items: items.filter((i) => i.categoryId === category.id).sort((a, b) => a.name.localeCompare(b.name, 'el')),
    }))
    .filter((g) => g.items.length > 0)
}
