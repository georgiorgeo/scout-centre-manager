import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useCentre } from '../App'
import { el, formatDate, formatMoney } from '../el'
import { useRemote } from '../remote'
import type { Booking, Space, StayType } from '../types'
import { BRANCHES, bookingUrls, daysOf } from './data'

function useBookingForPrint() {
  const { id = '' } = useParams()
  const { base } = useCentre()
  const urls = bookingUrls(base)
  const booking = useRemote<Booking>(urls.one(id))
  const spaces = useRemote<Space[]>(urls.spaces)
  return { id, booking, spaces: spaces.data }
}

function PrintFrame({ id, unit, children }: { id: string; unit?: string; children: ReactNode }) {
  return (
    <>
      <div className="page-head no-print">
        <p className="crumb">
          <Link to={`/bookings/${id}`}>{unit ?? el.bookings.title}</Link>
        </p>
        <button className="primary" onClick={() => print()}>
          {el.print.print}
        </button>
      </div>
      <article className="sheet">{children}</article>
    </>
  )
}

/** "Π.Κ. Αρκουδόρεμα" becomes "Αρκουδόρεμα", since the forms already say "Προσκοπικό Κέντρο". */
const bareName = (name: string) => name.replace(/^Π\.\s*Κ\.\s*/, '')

const Blank = ({ value }: { value?: string | null }) => <span className="blank">{value || ' '}</span>

/** T19 Annex 4, filled from the booking. What the data does not hold is left as lines to write on. */
export function ApprovalPrint() {
  const { id, booking, spaces } = useBookingForPrint()
  const { centre } = useCentre()
  const b = booking.data
  if (booking.error) return <p className="notice error">{booking.error}</p>
  if (booking.missing) return <p className="notice error">{el.errors.notFound}</p>
  if (!b) return <p className="notice">{el.common.loading}</p>
  if (b.status !== 'APPROVED' && b.status !== 'COMPLETED') return <p className="notice">{el.print.notApproved}</p>

  const spaceNames = b.spaceIds.map((sid) => spaces?.find((s) => s.id === sid)?.name).filter(Boolean)
  const deposit = b.payments.find((p) => p.kind === 'DEPOSIT')

  return (
    <PrintFrame id={id} unit={b.unitName}>
      {b.approvalNo && (
        <p className="sheet-right">
          {el.print.protocol}: {b.approvalNo}
        </p>
      )}
      <h1 className="sheet-title">{el.print.approvalTitle(bareName(centre.centreName))}</h1>
      <p>
        {el.print.to}: {b.applicantName}
        {b.applicantRole && (
          <>
            <br />
            {b.applicantRole}
          </>
        )}
        <br />
        {b.unitName}
      </p>
      <p>{el.print.dear}</p>
      <p>
        {el.print.approvalBody(
          formatDate(b.requestedOn),
          bareName(centre.centreName),
          formatDate(b.arrival),
          formatDate(b.departure),
          daysOf(b.arrival, b.departure),
        )}
      </p>
      <ul className="sheet-points">
        <li>
          {el.print.spaces} {spaceNames.length ? spaceNames.join(', ') : <Blank />}
        </li>
        <li>{el.print.contact(centre.contactPhone, centre.contactEmail)}</li>
        <li>
          {el.print.onArrival}
          <br />
          {el.print.rosterItem}
          <br />
          {el.print.sheetItem}
        </li>
        <li>{el.print.rules}</li>
        {deposit && <li>{el.print.deposit(formatMoney(deposit.amount), deposit.receiptNo)}</li>}
      </ul>
      <Signature date={b.decidedAt} />
    </PrintFrame>
  )
}

/** T19 Annex 5, filled from the booking's arrival figures. */
export function StatisticsSheetPrint() {
  const { id, booking } = useBookingForPrint()
  const { centre } = useCentre()
  const b = booking.data
  if (booking.error) return <p className="notice error">{booking.error}</p>
  if (booking.missing) return <p className="notice error">{el.errors.notFound}</p>
  if (!b) return <p className="notice">{el.common.loading}</p>

  const count = (branch: (typeof BRANCHES)[number]) => b.headcounts.find((h) => h.branch === branch)
  const sum = (key: 'men' | 'women') => b.headcounts.reduce((t, h) => t + h[key], 0)
  const cell = (n: number | undefined) => (b.headcounts.length ? String(n ?? 0) : '')

  return (
    <PrintFrame id={id} unit={b.unitName}>
      <h1 className="sheet-title">{el.print.sheetTitle}</h1>
      <dl className="sheet-fields">
        <dt>{el.print.sheetTo}</dt>
        <dd>{bareName(centre.centreName)}</dd>
        <dt>{el.print.sheetDates}</dt>
        <dd>
          {el.print.from} {formatDate(b.arrival)} {el.print.until} {formatDate(b.departure)}
        </dd>
        <dt>{el.print.unit}</dt>
        <dd>{b.unitName}</dd>
        <dt>{el.print.regionalOffice}</dt>
        <dd>
          <Blank value={b.regionalOffice} />
        </dd>
        <dt>{el.print.leaderName}</dt>
        <dd>{b.leaderName}</dd>
        <dt>{el.print.mobile}</dt>
        <dd>
          <Blank value={b.leaderPhone} />
        </dd>
        <dt>{el.print.email}</dt>
        <dd>
          <Blank value={b.leaderEmail} />
        </dd>
      </dl>
      <p className="sheet-label">{el.print.purpose}</p>
      <p className="sheet-lines">{b.purpose || ' '}</p>
      <p>
        {el.print.stayIn}:{' '}
        {(Object.keys(el.stayType) as StayType[]).map((t) => (
          <span key={t} className="tick">
            {t === b.stayType ? '☒' : '☐'} {el.stayType[t]}
          </span>
        ))}
      </p>
      <p className="sheet-label">{el.print.guests}</p>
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
              <td key={br}>{cell(count(br)?.men)}</td>
            ))}
            <td>{cell(sum('men'))}</td>
          </tr>
          <tr>
            <th>{el.bookingForm.women}</th>
            {BRANCHES.map((br) => (
              <td key={br}>{cell(count(br)?.women)}</td>
            ))}
            <td>{cell(sum('women'))}</td>
          </tr>
        </tbody>
      </table>
      <p className="sheet-label">{el.print.remarks}</p>
      <p className="sheet-lines">{' '}</p>
      <Signature date={null} />
    </PrintFrame>
  )
}

function Signature({ date }: { date: string | null }) {
  return (
    <div className="sheet-sign">
      <p>
        {el.print.date}: {date ? formatDate(date) : <Blank />}
      </p>
      <p>
        {el.print.signer}
        <br />
        <br />
        <br />
        {el.print.signature}
      </p>
    </div>
  )
}
