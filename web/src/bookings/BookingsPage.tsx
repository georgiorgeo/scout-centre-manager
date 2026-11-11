import { Link, useSearchParams } from 'react-router-dom'
import { useCentre } from '../App'
import { el, formatDate, formatMoney } from '../el'
import { useRemote } from '../remote'
import type { Booking } from '../types'
import { bookingUrls, nightsOf, peopleOf } from './data'

export default function BookingsPage() {
  const { base } = useCentre()
  const [params, setParams] = useSearchParams()
  const year = Number(params.get('year')) || new Date().getFullYear()
  const { data: bookings, error, loading } = useRemote<Booking[]>(bookingUrls(base).list(year))
  const setYear = (y: number) => setParams({ year: String(y) })

  const sorted = [...(bookings ?? [])].sort((a, b) => a.arrival.localeCompare(b.arrival))
  const waiting = sorted.filter((b) => b.status === 'REQUESTED')
  const others = sorted.filter((b) => b.status !== 'REQUESTED')

  return (
    <>
      <div className="page-head">
        <h1>{el.bookings.title}</h1>
        <div className="actions">
          <Link className="button" to={`/bookings/statistics?year=${year}`}>
            {el.bookings.statistics}
          </Link>
          <Link className="button primary" to="/bookings/new">
            {el.bookings.newBooking}
          </Link>
        </div>
      </div>

      <div className="year-switch">
        <button className="quiet" onClick={() => setYear(year - 1)} aria-label={el.bookings.previousYear}>
          ‹
        </button>
        <strong>{year}</strong>
        <button className="quiet" onClick={() => setYear(year + 1)} aria-label={el.bookings.nextYear}>
          ›
        </button>
      </div>

      {error && <p className="notice error">{error}</p>}
      {loading && !bookings && <p className="notice">{el.common.loading}</p>}
      {bookings && bookings.length === 0 && <p className="notice">{el.bookings.empty(year)}</p>}

      {waiting.length > 0 && (
        <section className="ledger">
          <h2>{el.bookings.waiting}</h2>
          <BookingRows rows={waiting} />
        </section>
      )}
      {others.length > 0 && (
        <section className="ledger">
          <h2>{el.bookings.all}</h2>
          <BookingRows rows={others} />
        </section>
      )}
    </>
  )
}

function BookingRows({ rows }: { rows: Booking[] }) {
  return (
    <ul>
      {rows.map((b) => (
        <li key={b.id} className={`booking-row status-${b.status.toLowerCase()}`}>
          <Link to={`/bookings/${b.id}`}>
            <span className="booking-dates">
              <b>{formatDate(b.arrival)}</b>
              <small>{el.bookings.nights(nightsOf(b.arrival, b.departure))}</small>
            </span>
            <span className="booking-who">
              <span className="ledger-name">{b.unitName}</span>
              <small>
                {el.bookings.people(peopleOf(b))}, {el.stayType[b.stayType]}
                {b.priority && <>, {el.bookings.priority}</>}
              </small>
            </span>
            <span className="booking-state">
              <span className={`tag status-${b.status.toLowerCase()}`}>{el.bookingStatus[b.status]}</span>
              {b.expectedTotal != null && (
                <small>{el.bookings.paidOf(formatMoney(b.paidTotal), formatMoney(b.expectedTotal))}</small>
              )}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
