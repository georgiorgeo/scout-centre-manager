import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useCentre } from '../App'
import { newId, today } from '../api'
import { el, formatDate } from '../el'
import { useList } from '../offline'
import type { Count } from '../types'
import { saveCount, urls } from './data'

export default function CountsPage() {
  const { base } = useCentre()
  const navigate = useNavigate()
  const { data: counts, loading } = useList<Count[]>(urls(base).counts)
  const [label, setLabel] = useState(String(new Date().getFullYear()))
  const [startedOn, setStartedOn] = useState(today())

  if (!counts) return <p className="notice">{loading ? el.common.loading : el.common.nothingSaved}</p>

  const start = async (e: FormEvent) => {
    e.preventDefault()
    const count: Count = { id: newId(), label: label.trim(), startedOn, closedAt: null, lines: [] }
    await saveCount(base, count)
    navigate(`/inventory/counts/${count.id}`)
  }

  return (
    <>
      <p className="crumb">
        <Link to="/inventory">{el.inventory.title}</Link>
      </p>
      <h1>{el.counts.title}</h1>

      {counts.length === 0 && <p className="notice">{el.counts.empty}</p>}
      <ul className="plain-list">
        {counts.map((c) => (
          <li key={c.id}>
            <Link to={`/inventory/counts/${c.id}`}>
              <strong>{c.label}</strong>
              <span>{formatDate(c.startedOn)}</span>
              <span className={c.closedAt ? 'tag' : 'tag live'}>{c.closedAt ? el.counts.closed : el.counts.open}</span>
            </Link>
          </li>
        ))}
      </ul>

      <form className="form" onSubmit={start}>
        <h2>{el.counts.start}</h2>
        <div className="row">
          <label>
            {el.counts.label}
            <input required value={label} onChange={(e) => setLabel(e.target.value)} />
          </label>
          <label>
            {el.counts.startedOn}
            <input required type="date" value={startedOn} onChange={(e) => setStartedOn(e.target.value)} />
          </label>
        </div>
        <div className="actions">
          <button className="primary" type="submit">
            {el.counts.start}
          </button>
        </div>
      </form>
    </>
  )
}
