import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useCentre } from '../App'
import { post } from '../api'
import { el, formatDate, formatMoney } from '../el'
import { orNull, useAction, useRemote } from '../remote'
import type { Booking, Space } from '../types'
import { bookingUrls, daysOf, isEditable, nightsOf, peopleOf } from './data'
import Loans from './Loans'
import Payments from './Payments'

export default function BookingPage() {
  const { id = '' } = useParams()
  const { base } = useCentre()
  const urls = bookingUrls(base)
  const { data: booking, setData, error, loading, reload } = useRemote<Booking>(urls.one(id))
  const { data: spaces } = useRemote<Space[]>(urls.spaces)

  if (error) return <p className="notice error">{error}</p>
  if (!booking) return <p className="notice">{loading ? el.common.loading : el.errors.notFound}</p>

  const b = booking
  const spaceNames = b.spaceIds.map((sid) => spaces?.find((s) => s.id === sid)?.name).filter(Boolean)
  const wants = (['wantsPlateau', 'wantsDorm', 'wantsKitchen', 'wantsTents'] as const)
    .filter((k) => b[k])
    .map((k) => el.bookingForm[k])
  if (b.otherMaterial) wants.push(b.otherMaterial)
  const multiDay = nightsOf(b.arrival, b.departure) > 0
  const live = b.status === 'APPROVED' || b.status === 'COMPLETED'

  return (
    <>
      <p className="crumb">
        <Link to={`/bookings?year=${b.arrival.slice(0, 4)}`}>{el.bookings.title}</Link>
      </p>
      <div className="page-head">
        <h1>
          {b.unitName} <small>{el.booking.applied(formatDate(b.requestedOn))}</small>
        </h1>
        <span className={`tag status-${b.status.toLowerCase()}`}>{el.bookingStatus[b.status]}</span>
      </div>

      {!b.rulesAccepted && <p className="notice warn">{el.booking.rulesNotAccepted}</p>}
      {live && multiDay && !b.fireDrillOn && <p className="notice warn">{el.booking.fireDrillMissing}</p>}

      <dl className="facts">
        <dt>{el.booking.dates}</dt>
        <dd>
          {formatDate(b.arrival)} – {formatDate(b.departure)}
          <small>
            {el.bookingForm.days(daysOf(b.arrival, b.departure))}, {el.bookings.nights(nightsOf(b.arrival, b.departure))}
          </small>
        </dd>
        <dt>{el.booking.group}</dt>
        <dd>
          {el.bookings.people(peopleOf(b))}: {b.minors} {el.bookingForm.minors.toLocaleLowerCase('el')}, {b.adults}{' '}
          {el.bookingForm.adults.toLocaleLowerCase('el')}
          <small>
            {el.stayType[b.stayType]}
            {b.regionalOffice && <>, {b.regionalOffice}</>}
            {b.purpose && <>, {b.purpose}</>}
          </small>
        </dd>
        <dt>{el.bookingForm.applicantName}</dt>
        <dd>
          {b.applicantName}
          {b.applicantRole && <small>{b.applicantRole}</small>}
        </dd>
        <dt>{el.booking.leader}</dt>
        <dd>
          {b.leaderName}
          <small>
            {b.leaderPhone && <a href={`tel:${b.leaderPhone}`}>{b.leaderPhone}</a>}
            {b.leaderPhone && b.leaderEmail && ', '}
            {b.leaderEmail && <a href={`mailto:${b.leaderEmail}`}>{b.leaderEmail}</a>}
          </small>
        </dd>
        <dt>{el.booking.requested}</dt>
        <dd>{wants.length ? wants.join(', ') : el.booking.none}</dd>
        <dt>{el.bookingForm.spaces}</dt>
        <dd>{spaceNames.length ? spaceNames.join(', ') : el.booking.none}</dd>
        <dt>{el.booking.fireDrill}</dt>
        <dd>{b.fireDrillOn ? formatDate(b.fireDrillOn) : el.booking.none}</dd>
        {b.decidedAt && (
          <>
            <dt>{el.booking.decision}</dt>
            <dd>
              {el.booking.decidedOn(formatDate(b.decidedAt))}
              {b.approvalNo && <small>{`${el.booking.approvalNo}: ${b.approvalNo}`}</small>}
              {b.decisionNote && <small>{b.decisionNote}</small>}
            </dd>
          </>
        )}
      </dl>

      <div className="actions">
        {isEditable(b) && (
          <Link className="button" to={`/bookings/${b.id}/edit`}>
            {el.booking.edit}
          </Link>
        )}
        {live && (
          <>
            <Link className="button" to={`/bookings/${b.id}/roster`}>
              {el.roster.open}
            </Link>
            <Link className="button" to={`/bookings/${b.id}/print/approval`}>
              {el.print.approval}
            </Link>
            <Link className="button" to={`/bookings/${b.id}/print/statistics`}>
              {el.print.statisticsSheet}
            </Link>
          </>
        )}
      </div>

      <Decision booking={b} onChange={setData} />
      <Money booking={b} />
      <Payments booking={b} onChange={reload} />
      {live && <Loans booking={b} onChange={reload} />}
    </>
  )
}

function Decision({ booking, onChange }: { booking: Booking; onChange: (b: Booking) => void }) {
  const { base, isLeader } = useCentre()
  const [approvalNo, setApprovalNo] = useState('')
  const [note, setNote] = useState('')
  const action = useAction()
  const url = bookingUrls(base).one(booking.id)

  const decide = async (what: 'approve' | 'reject' | 'cancel' | 'complete') => {
    if (what === 'cancel' && !confirm(el.booking.confirmCancel)) return
    const body = what === 'complete' ? {} : { approvalNo: orNull(approvalNo), note: orNull(note) }
    const updated = await action.run(() => post<Booking>(`${url}/${what}`, body))
    if (updated) onChange(updated)
  }

  const waiting = booking.status === 'REQUESTED'
  const approved = booking.status === 'APPROVED'
  if (!waiting && !approved) return null

  return (
    <section className="form decision">
      <h2>{el.booking.decision}</h2>
      {isLeader && (
        <div className="row">
          {waiting && (
            <label>
              {el.booking.approvalNo}
              <input value={approvalNo} onChange={(e) => setApprovalNo(e.target.value)} />
            </label>
          )}
          <label>
            {el.booking.decisionNote}
            <input value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
        </div>
      )}
      <div className="actions">
        {isLeader && waiting && (
          <>
            <button className="primary" disabled={action.busy} onClick={() => decide('approve')}>
              {el.booking.approve}
            </button>
            <button disabled={action.busy} onClick={() => decide('reject')}>
              {el.booking.reject}
            </button>
          </>
        )}
        {approved && booking.headcounts.length > 0 && (
          <button className="primary" disabled={action.busy} onClick={() => decide('complete')}>
            {el.booking.complete}
          </button>
        )}
        {isLeader && (
          <button className="quiet danger" disabled={action.busy} onClick={() => decide('cancel')}>
            {el.booking.cancel}
          </button>
        )}
      </div>
      {approved && booking.headcounts.length === 0 && <p className="help">{el.booking.completeNeedsHeadcounts}</p>}
      {!isLeader && waiting && <p className="help">{el.common.leaderOnly}</p>}
      {action.error && <p className="notice error">{action.error}</p>}
    </section>
  )
}

function Money({ booking: b }: { booking: Booking }) {
  return (
    <section className="money">
      <h2>{el.booking.money}</h2>
      <dl className="facts">
        <dt>{el.booking.expected}</dt>
        <dd>{b.expectedTotal == null ? el.booking.none : formatMoney(b.expectedTotal)}</dd>
        <dt>{el.booking.deposit}</dt>
        <dd>{b.depositDue == null ? el.booking.none : formatMoney(b.depositDue)}</dd>
        <dt>{el.booking.paid}</dt>
        <dd>{formatMoney(b.paidTotal)}</dd>
        {b.expectedTotal != null && (
          <>
            <dt>{el.booking.remaining}</dt>
            <dd>{formatMoney(b.expectedTotal - b.paidTotal)}</dd>
          </>
        )}
      </dl>
    </section>
  )
}
