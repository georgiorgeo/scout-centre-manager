import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useCentre } from '../App'
import { el, formatDate, formatNumber } from '../el'
import { useList } from '../offline'
import type { Count, CountLine, Item } from '../types'
import { groupByCategory, recordLine, setCountClosed, urls, useInventory } from './data'

export default function CountPage() {
  const { id = '' } = useParams()
  const { base, isLeader } = useCentre()
  const { categories, items, loading: loadingItems } = useInventory(base)
  const { data: count, loading: loadingCount } = useList<Count>(urls(base).count(id))
  const loading = loadingItems || loadingCount
  const [onlyUncounted, setOnlyUncounted] = useState(false)

  const lines = useMemo(() => new Map((count?.lines ?? []).map((l) => [l.itemId, l])), [count])
  // What each item had before this count started, to show next to the new number.
  const [before, setBefore] = useState<Map<string, number | null>>()
  useEffect(() => {
    if (!before && items && count) {
      setBefore(new Map(items.map((i) => [i.id, lines.has(i.id) ? null : i.lastQuantity])))
    }
  }, [before, items, count, lines])

  if (!count || !items || !categories) return <p className="notice">{loading ? el.common.loading : el.common.nothingSaved}</p>

  const active = items.filter((i) => !i.archived)
  const done = active.filter((i) => lines.has(i.id)).length
  const closed = count.closedAt != null
  const groups = groupByCategory(
    categories,
    onlyUncounted ? active.filter((i) => !lines.has(i.id)) : active,
  )

  return (
    <>
      <p className="crumb">
        <Link to="/inventory/counts">{el.counts.title}</Link>
      </p>
      <div className="page-head">
        <h1>
          {count.label} <small>{formatDate(count.startedOn)}</small>
        </h1>
        <div className="actions">
          {!closed && <button onClick={() => setCountClosed(base, count, true)}>{el.counts.close}</button>}
          {closed && isLeader && <button onClick={() => setCountClosed(base, count, false)}>{el.counts.reopen}</button>}
        </div>
      </div>

      <div className="progress">
        <progress value={done} max={Math.max(active.length, 1)} />
        <span>{el.counts.progress(done, active.length)}</span>
      </div>
      {closed && <p className="notice">{el.counts.closedInfo}</p>}
      <label className="check">
        <input type="checkbox" checked={onlyUncounted} onChange={(e) => setOnlyUncounted(e.target.checked)} />
        {el.counts.onlyUncounted}
      </label>
      {groups.length === 0 && <p className="notice">{el.counts.allCounted}</p>}
      {!closed && (
        <div className="add-during-count">
          <p className="help">{el.counts.addItemHelp}</p>
          <Link className="button" to={`/inventory/items/new?back=${encodeURIComponent(`/inventory/counts/${count.id}`)}`}>
            + {el.counts.addItem}
          </Link>
        </div>
      )}

      {groups.map(({ category, items: rows }) => (
        <section key={category.id} className="ledger counting">
          <h2>{category.name}</h2>
          <ul>
            {rows.map((item) => (
              <CountRow
                key={item.id}
                item={item}
                line={lines.get(item.id)}
                before={before?.get(item.id) ?? null}
                disabled={closed}
                onRecord={(quantity, note) => recordLine(base, count, item, quantity, note)}
              />
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}

interface RowProps {
  item: Item
  line: CountLine | undefined
  before: number | null
  disabled: boolean
  onRecord: (quantity: number, note: string | null) => void
}

function CountRow({ item, line, before, disabled, onRecord }: RowProps) {
  const [text, setText] = useState(line ? String(line.quantity) : '')
  const [note, setNote] = useState(line?.note ?? '')

  const record = (value: string, withNote = note) => {
    const quantity = Number(value.replace(',', '.'))
    if (value.trim() === '' || !Number.isFinite(quantity) || quantity < 0) return
    if (line && line.quantity === quantity && (line.note ?? '') === withNote) return
    onRecord(quantity, withNote.trim() || null)
  }
  const step = (by: number) => {
    const next = Math.max(0, (text === '' ? (before ?? 0) : Number(text.replace(',', '.')) || 0) + by)
    setText(String(next))
    record(String(next))
  }

  return (
    <li className={line ? 'counted' : undefined}>
      <div className="count-name">
        <span className="ledger-name">
          {item.name}
          {item.location && <small className="ledger-place">{item.location}</small>}
        </span>
        {before != null && (
          <small>
            {el.counts.before}: {formatNumber(before)} {item.unit}
          </small>
        )}
      </div>
      <div className="stepper">
        <button type="button" disabled={disabled} onClick={() => step(-1)} aria-label={el.counts.less}>
          −
        </button>
        <input
          inputMode="decimal"
          disabled={disabled}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => record(text)}
          aria-label={el.counts.quantityOf(item.name)}
        />
        <button type="button" disabled={disabled} onClick={() => step(1)} aria-label={el.counts.more}>
          +
        </button>
      </div>
      <input
        className="count-note"
        disabled={disabled}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        onBlur={() => line && record(text, note)}
        placeholder={el.counts.notePlaceholder}
        aria-label={el.counts.notePlaceholder}
      />
    </li>
  )
}
