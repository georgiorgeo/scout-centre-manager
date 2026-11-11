import { Link, useSearchParams } from 'react-router-dom'
import { useCentre } from '../App'
import { el, formatNumber } from '../el'
import { useRemote } from '../remote'
import type { Booking, StayType, YearStatistics } from '../types'
import { BRANCHES, bookingUrls } from './data'

/** The yearly figures T19 §2.8 asks every centre to send by 31 December. */
export default function StatisticsPage() {
  const { base, centre } = useCentre()
  const [params, setParams] = useSearchParams()
  const year = Number(params.get('year')) || new Date().getFullYear()
  const urls = bookingUrls(base)
  const { data: stats, error } = useRemote<YearStatistics>(urls.statistics(year))
  const { data: bookings } = useRemote<Booking[]>(urls.list(year))

  // Stays counted in the statistics that still lack the per-branch figures of Annex 5.
  const withoutHeadcounts = (bookings ?? []).filter(
    (b) =>
      (b.status === 'APPROVED' || b.status === 'COMPLETED') &&
      b.arrival.startsWith(String(year)) &&
      b.headcounts.length === 0,
  )

  const branch = (br: (typeof BRANCHES)[number]) => stats?.byBranch.find((x) => x.branch === br)
  const men = (stats?.byBranch ?? []).reduce((t, x) => t + x.men, 0)
  const women = (stats?.byBranch ?? []).reduce((t, x) => t + x.women, 0)

  return (
    <>
      <div className="page-head no-print">
        <p className="crumb">
          <Link to={`/bookings?year=${year}`}>{el.bookings.title}</Link>
        </p>
        <button className="primary" onClick={() => print()}>
          {el.print.print}
        </button>
      </div>
      <div className="year-switch no-print">
        <button className="quiet" onClick={() => setParams({ year: String(year - 1) })} aria-label={el.bookings.previousYear}>
          ‹
        </button>
        <strong>{year}</strong>
        <button className="quiet" onClick={() => setParams({ year: String(year + 1) })} aria-label={el.bookings.nextYear}>
          ›
        </button>
      </div>

      <h1>
        {el.statistics.title(year)} <small>{centre.centreName}</small>
      </h1>
      <p className="help no-print">{el.statistics.help}</p>
      {error && <p className="notice error">{error}</p>}
      {withoutHeadcounts.length > 0 && (
        <div className="notice warn no-print">
          <p>{el.statistics.missingHeadcounts(withoutHeadcounts.length)}</p>
          <ul>
            {withoutHeadcounts.map((b) => (
              <li key={b.id}>
                {b.status === 'APPROVED' ? <Link to={`/bookings/${b.id}/edit`}>{b.unitName}</Link> : b.unitName}
              </li>
            ))}
          </ul>
        </div>
      )}

      {stats && (
        <>
          <div className="totals">
            <div>
              <b>{formatNumber(stats.stays)}</b>
              <span>{el.statistics.stays}</span>
            </div>
            <div>
              <b>{formatNumber(stats.people)}</b>
              <span>{el.statistics.people}</span>
            </div>
            <div>
              <b>{formatNumber(stats.personNights)}</b>
              <span>{el.statistics.personNights}</span>
            </div>
          </div>

          <h2>{el.statistics.byBranch}</h2>
          <div className="table-wrap">
            <table className="sheet-table">
              <thead>
                <tr>
                  <th />
                  {BRANCHES.map((br) => (
                    <th key={br}>{el.branch[br]}</th>
                  ))}
                  <th>{el.bookingForm.total}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th>{el.bookingForm.men}</th>
                  {BRANCHES.map((br) => (
                    <td key={br}>{branch(br)?.men ?? 0}</td>
                  ))}
                  <td>{men}</td>
                </tr>
                <tr>
                  <th>{el.bookingForm.women}</th>
                  {BRANCHES.map((br) => (
                    <td key={br}>{branch(br)?.women ?? 0}</td>
                  ))}
                  <td>{women}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <h2>{el.statistics.byStayType}</h2>
          <div className="table-wrap">
            <table className="sheet-table">
              <thead>
                <tr>
                  <th />
                  <th>{el.statistics.stays}</th>
                  <th>{el.statistics.people}</th>
                  <th>{el.statistics.personNights}</th>
                </tr>
              </thead>
              <tbody>
                {(Object.keys(el.stayType) as StayType[]).map((t) => {
                  const row = stats.byStayType.find((x) => x.stayType === t)
                  return (
                    <tr key={t}>
                      <th>{el.stayType[t]}</th>
                      <td>{row?.stays ?? 0}</td>
                      <td>{row?.people ?? 0}</td>
                      <td>{row?.personNights ?? 0}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  )
}
