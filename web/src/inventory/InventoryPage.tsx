import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useCentre } from '../App'
import { today } from '../api'
import { el, formatDate, formatNumber } from '../el'
import type { Item, Unit } from '../types'
import { groupByCategory, needingAttention, pieceName, piecesOf, placeholderCount, useInventory, type Attention } from './data'
import PhotoSlot from './PhotoSlot'

export default function InventoryPage() {
  const { base } = useCentre()
  const { categories, items, units, loading, error } = useInventory(base)
  const [query, setQuery] = useState('')
  const [showArchived, setShowArchived] = useState(false)

  const attention = useMemo(() => needingAttention(items ?? [], units ?? [], today()), [items, units])
  const groups = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('el')
    const visible = (items ?? []).filter(
      (i) => (showArchived || !i.archived) && (!q || i.name.toLocaleLowerCase('el').includes(q)),
    )
    return groupByCategory(categories ?? [], visible)
  }, [categories, items, query, showArchived])

  if (error) return <p className="notice error">{error}</p>
  if (!items || !categories) return <p className="notice">{loading ? el.common.loading : el.common.nothingSaved}</p>

  return (
    <>
      <div className="page-head">
        <h1>{el.inventory.title}</h1>
        <div className="actions">
          <Link className="button" to="/inventory/counts">
            {el.inventory.counts}
          </Link>
          <Link className="button primary" to="/inventory/items/new">
            {el.inventory.newItem}
          </Link>
        </div>
      </div>

      {attention.length > 0 && <AttentionList entries={attention} units={units ?? []} />}

      {items.length === 0 ? (
        <div className="empty">
          <p>{el.inventory.empty}</p>
          <Link className="button" to="/inventory/import">
            {el.inventory.importExcel}
          </Link>
        </div>
      ) : (
        <>
          <div className="filters">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={el.common.search}
              aria-label={el.common.search}
            />
            <label className="check">
              <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
              {el.inventory.showArchived}
            </label>
          </div>
          {groups.length === 0 && <p className="notice">{el.inventory.noMatch}</p>}
          {groups.map(({ category, items: rows }) => (
            <section key={category.id} className="ledger">
              <h2>{category.name}</h2>
              <ul>
                {rows.map((item) => (
                  <ItemRow key={item.id} base={base} item={item} pieces={piecesOf(units, item.id)} />
                ))}
              </ul>
            </section>
          ))}
          <p className="footnote">
            <Link to="/inventory/import">{el.inventory.importExcel}</Link>
          </p>
        </>
      )}
    </>
  )
}

/**
 * One item. With a single kind of piece its photo sits on the item's line; with more,
 * each piece gets its own line underneath, so every real object can be matched to a photo.
 */
function ItemRow({ base, item, pieces }: { base: string; item: Item; pieces: Unit[] }) {
  const empty = placeholderCount(item, pieces)
  const single = pieces.length <= 1 && empty === 0
  return (
                  <li className={item.archived ? 'archived' : undefined}>
                    <Link to={`/inventory/items/${item.id}`}>
                      {single && <PhotoSlot base={base} photoId={pieces[0]?.photoId ?? null} />}
                      <span className="ledger-name">
                        {item.name}
                        <small className="ledger-place">{item.location ?? el.inventory.noLocation}</small>
                      </span>
                      <span className="ledger-qty">
                        {item.lastQuantity == null ? (
                          <small>{el.inventory.neverCounted}</small>
                        ) : (
                          <>
                            <b>{formatNumber(item.lastQuantity)}</b> {item.unit}
                            <small>{el.inventory.lastCount(item.lastCountLabel ?? '')}</small>
                          </>
                        )}
                      </span>
                    </Link>
                    {!single && (
                      <ul className="pieces">
                        {pieces.map((piece) => (
                          <li key={piece.id}>
                            <PhotoSlot base={base} photoId={piece.photoId} name={pieceName(piece, pieces)} />
                            <span className={piece.label ? undefined : 'muted'}>{pieceName(piece, pieces)}</span>
                            <span className="piece-count">×{piece.copies}</span>
                          </li>
                        ))}
                        {empty > 0 && (
                          <li>
                            <PhotoSlot base={base} photoId={null} />
                            <span className="muted">{el.item.placeholders(empty)}</span>
                          </li>
                        )}
                      </ul>
                    )}
                  </li>
  )
}

function AttentionList({ entries, units }: { entries: Attention[]; units: Unit[] }) {
  const [open, setOpen] = useState(false)
  return (
    <section className="attention">
      <button className="attention-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        {el.inventory.attention(entries.length)}
      </button>
      {open && (
        <ul>
          {entries.map(({ unit, item, reasons }) => (
            <li key={unit.id}>
              <Link to={`/inventory/items/${item.id}`}>
                <span>
                  {item.name}, {pieceName(unit, piecesOf(units, item.id))}
                </span>
                <span className="attention-why">
                  {reasons
                    .map((r) => el.inventory.reasons[r.kind] + (r.date ? ' ' + formatDate(r.date) : ''))
                    .join(', ')}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
