import { Link } from 'react-router-dom'
import { useCentre } from '../App'
import { today } from '../api'
import { el } from '../el'
import { useRemote } from '../remote'
import type { Booking } from '../types'
import { bookingUrls, peopleOf } from './data'
import { BookingRows } from './BookingsPage'

const pad = (n: number) => String(n).padStart(2, '0')
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`

/** "2026-11" as year and zero-based month; anything else is the current month. */
export function parseMonth(text: string | null) {
  const match = /^(\d{4})-(\d{2})$/.exec(text ?? '')
  const now = new Date()
  if (!match) return { year: now.getFullYear(), month: now.getMonth() }
  return { year: Number(match[1]), month: Math.min(11, Math.max(0, Number(match[2]) - 1)) }
}

export const monthParam = (year: number, month: number) => `${year}-${pad(month + 1)}`

/** Stays that hold the centre: rejected and cancelled ones do not. */
const holds = (b: Booking) => b.status !== 'REJECTED' && b.status !== 'CANCELLED'

/** A month grid, Monday first, with every stay on each day it covers. */
export default function CalendarView({
  year,
  month,
  onMonth,
}: {
  year: number
  month: number
  onMonth: (year: number, month: number) => void
}) {
  const { base } = useCentre()
  const urls = bookingUrls(base)
  // The list is by arrival year, so a January calendar also needs stays that began in December.
  const thisYear = useRemote<Booking[]>(urls.list(year))
  const lastYear = useRemote<Booking[]>(month === 0 ? urls.list(year - 1) : null)

  const first = iso(year, month, 1)
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const last = iso(year, month, daysInMonth)
  const lead = (new Date(year, month, 1).getDay() + 6) % 7
  const todayIso = today()

  const all = [...(month === 0 ? (lastYear.data ?? []) : []), ...(thisYear.data ?? [])]
  const inMonth = all
    .filter((b) => b.arrival <= last && b.departure >= first)
    .sort((a, b) => a.arrival.localeCompare(b.arrival))
  const shown = inMonth.filter(holds)
  const loading = (thisYear.loading && !thisYear.data) || (month === 0 && lastYear.loading && !lastYear.data)
  const error = thisYear.error ?? lastYear.error

  const step = (delta: number) => {
    const d = new Date(year, month + delta, 1)
    onMonth(d.getFullYear(), d.getMonth())
  }

  const cells: (number | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ]
  while (cells.length % 7) cells.push(null)

  return (
    <>
      <div className="year-switch">
        <button className="quiet" onClick={() => step(-1)} aria-label={el.calendar.previousMonth}>
          ‹
        </button>
        <strong>
          {el.calendar.months[month]} {year}
        </strong>
        <button className="quiet" onClick={() => step(1)} aria-label={el.calendar.nextMonth}>
          ›
        </button>
      </div>

      {error && <p className="notice error">{error}</p>}
      {loading && <p className="notice">{el.common.loading}</p>}

      <div className="calendar" role="grid" aria-label={`${el.calendar.months[month]} ${year}`}>
        {el.calendar.weekdays.map((w) => (
          <div key={w} className="calendar-head" role="columnheader">
            {w}
          </div>
        ))}
        {cells.map((day, i) => {
          if (day == null) return <div key={`blank-${i}`} className="calendar-day blank" aria-hidden />
          const date = iso(year, month, day)
          const stays = shown.filter((b) => b.arrival <= date && b.departure >= date)
          const people = stays.reduce((t, b) => t + peopleOf(b), 0)
          return (
            <div
              key={date}
              role="gridcell"
              className={`calendar-day${date === todayIso ? ' today' : ''}${stays.length ? ' busy' : ''}`}
            >
              <span className="calendar-date">
                {day}
                {people > 0 && <small>{el.calendar.people(people)}</small>}
              </span>
              {stays.map((b) => (
                <Link
                  key={b.id}
                  to={`/bookings/${b.id}`}
                  className={`calendar-stay status-${b.status.toLowerCase()}${b.arrival === date ? ' starts' : ''}${
                    b.departure === date ? ' ends' : ''
                  }`}
                  title={`${b.unitName}, ${el.bookingStatus[b.status]}`}
                >
                  {b.unitName}
                </Link>
              ))}
            </div>
          )
        })}
      </div>

      <p className="calendar-key">
        <span className="calendar-stay status-requested">{el.bookingStatus.REQUESTED}</span>
        <span className="calendar-stay status-approved">{el.bookingStatus.APPROVED}</span>
        <span className="calendar-stay status-completed">{el.bookingStatus.COMPLETED}</span>
      </p>

      {!loading && inMonth.length === 0 && <p className="notice">{el.calendar.empty}</p>}
      {inMonth.length > 0 && (
        <section className="ledger">
          <h2>{el.calendar.monthList}</h2>
          <BookingRows rows={inMonth} />
        </section>
      )}
    </>
  )
}
