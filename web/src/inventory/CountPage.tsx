import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useCentre } from '../App'
import { el, formatDate, formatNumber } from '../el'
import { useList } from '../offline'
import type { Count, CountLine, Item, Unit } from '../types'
import {
  groupByCategory,
  pieceName,
  piecesOf,
  placeholderCount,
  recordLine,
  setCountClosed,
  urls,
  useInventory,
} from './data'
import PhotoSlot from './PhotoSlot'

const lineKey = (itemId: string, unitId: string | null) => `${itemId}:${unitId ?? ''}`

export default function CountPage() {
  const { id = '' } = useParams()
  const { base, isLeader } = useCentre()
  const { categories, items, units, loading: loadingItems } = useInventory(base)
  const { data: count, loading: loadingCount } = useList<Count>(urls(base).count(id))
  const loading = loadingItems || loadingCount
  const [onlyUncounted, setOnlyUncounted] = useState(false)

  const lines = useMemo(
    () => new Map((count?.lines ?? []).map((l) => [lineKey(l.itemId, l.unitId ?? null), l])),
    [count],
  )
  // What each item had before this count started, to show next to the new number.
  const [before, setBefore] = useState<Map<string, number | null>>()
  useEffect(() => {
    if (!before && items && count) {
      const touched = new Set(count.lines.map((l) => l.itemId))
      setBefore(new Map(items.map((i) => [i.id, touched.has(i.id) ? null : i.lastQuantity])))
    }
  }, [before, items, count])

  if (!count || !items || !categories) return <p className="notice">{loading ? el.common.loading : el.common.nothingSaved}</p>

  // An item with pieces is counted once every piece is.
  const isCounted = (item: Item) => {
    const pieces = piecesOf(units, item.id)
    return pieces.length === 0 ? lines.has(lineKey(item.id, null)) : pieces.every((p) => lines.has(lineKey(item.id, p.id)))
  }
  const active = items.filter((i) => !i.archived)
  const done = active.filter(isCounted).length
  const closed = count.closedAt != null
  const groups = groupByCategory(categories, onlyUncounted ? active.filter((i) => !isCounted(i)) : active)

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
            {rows.map((item) => {
              const pieces = piecesOf(units, item.id)
              const record = (unitId: string | null) => (quantity: number, note: string | null) =>
                recordLine(base, count, item, unitId, quantity, note)
              const itemBefore = before?.get(item.id) ?? null
              const place = item.location && <small className="ledger-place">{item.location}</small>
              if (pieces.length === 0) {
                return (
                  <CountRow
                    key={item.id}
                    title={
                      <span className="ledger-name">
                        {item.name}
                        {place}
                      </span>
                    }
                    hint={itemBefore != null ? `${el.counts.before}: ${formatNumber(itemBefore)} ${item.unit}` : null}
                    ariaName={item.name}
                    line={lines.get(lineKey(item.id, null))}
                    start={itemBefore}
                    disabled={closed}
                    onRecord={record(null)}
                  />
                )
              }
              return (
                <PiecedItem
                  key={item.id}
                  base={base}
                  item={item}
                  pieces={pieces}
                  lines={lines}
                  before={itemBefore}
                  disabled={closed}
                  record={record}
                />
              )
            })}
          </ul>
        </section>
      ))}
    </>
  )
}

interface PiecedProps {
  base: string
  item: Item
  pieces: Unit[]
  lines: Map<string, CountLine>
  before: number | null
  disabled: boolean
  record: (unitId: string | null) => (quantity: number, note: string | null) => void
}

/** An item counted piece by piece, with the sum on its own line. */
function PiecedItem({ base, item, pieces, lines, before, disabled, record }: PiecedProps) {
  const restLine = lines.get(lineKey(item.id, null))
  // Pieces of the last count that have no row yet are counted together.
  const showRest = placeholderCount(item, pieces) > 0 || restLine != null
  const counted = [...pieces.map((p) => lines.get(lineKey(item.id, p.id))), restLine].filter((l) => l != null)
  const total = counted.reduce((sum, l) => sum + l.quantity, 0)

  return (
    <li className="pieced">
      <div className="count-name">
        <span className="ledger-name">
          {item.name}
          {item.location && <small className="ledger-place">{item.location}</small>}
        </span>
        <small>
          {el.counts.total}: <b>{counted.length > 0 ? formatNumber(total) : '–'}</b> {item.unit}
          {before != null && ` · ${el.counts.before}: ${formatNumber(before)}`}
        </small>
      </div>
      <ul className="pieces">
        {pieces.map((piece) => {
          const name = pieceName(piece, pieces)
          return (
            <CountRow
              key={piece.id}
              photo={<PhotoSlot base={base} photoId={piece.photoId} name={name} />}
              title={<span className={piece.label ? 'ledger-name' : 'ledger-name muted'}>{name}</span>}
              hint={el.counts.expected(piece.copies)}
              ariaName={`${item.name}, ${name}`}
              line={lines.get(lineKey(item.id, piece.id))}
              start={piece.copies}
              disabled={disabled}
              onRecord={record(piece.id)}
            />
          )
        })}
        {showRest && (
          <CountRow
            photo={<PhotoSlot base={base} photoId={null} />}
            title={<span className="ledger-name muted">{el.counts.rest}</span>}
            hint={null}
            ariaName={`${item.name}, ${el.counts.rest}`}
            line={restLine}
            start={placeholderCount(item, pieces)}
            disabled={disabled}
            onRecord={record(null)}
          />
        )}
      </ul>
    </li>
  )
}

interface RowProps {
  photo?: ReactNode
  title: ReactNode
  hint: string | null
  ariaName: string
  line: CountLine | undefined
  /** Where the − and + buttons start from before anything is typed. */
  start: number | null
  disabled: boolean
  onRecord: (quantity: number, note: string | null) => void
}

function CountRow({ photo, title, hint, ariaName, line, start, disabled, onRecord }: RowProps) {
  const [text, setText] = useState(line ? String(line.quantity) : '')
  const [note, setNote] = useState(line?.note ?? '')

  const record = (value: string, withNote = note) => {
    const quantity = Number(value.replace(',', '.'))
    if (value.trim() === '' || !Number.isFinite(quantity) || quantity < 0) return
    if (line && line.quantity === quantity && (line.note ?? '') === withNote) return
    onRecord(quantity, withNote.trim() || null)
  }
  const step = (by: number) => {
    const next = Math.max(0, (text === '' ? (start ?? 0) : Number(text.replace(',', '.')) || 0) + by)
    setText(String(next))
    record(String(next))
  }

  return (
    <li className={line ? 'counted' : undefined}>
      {photo}
      <div className="count-name">
        {title}
        {hint && <small>{hint}</small>}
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
          aria-label={el.counts.quantityOf(ariaName)}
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
