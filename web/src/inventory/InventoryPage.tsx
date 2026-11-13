import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useCentre } from '../App'
import { today } from '../api'
import { el, formatDate, formatNumber } from '../el'
import { groupByCategory, needingAttention, useInventory, type Attention } from './data'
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

      {attention.length > 0 && <AttentionList entries={attention} />}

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
                  <li key={item.id} className={item.archived ? 'archived' : undefined}>
                    <Link to={`/inventory/items/${item.id}`}>
                      <PhotoSlot />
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
                  </li>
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

function AttentionList({ entries }: { entries: Attention[] }) {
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
                  {item.name}, {unit.label}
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
