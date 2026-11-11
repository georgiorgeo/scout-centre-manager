import { useState, type FormEvent } from 'react'
import { useCentre } from '../App'
import { del, newId, put, today } from '../api'
import { el, formatDate, formatMoney } from '../el'
import { numberOrNull, orNull, useAction } from '../remote'
import type { Booking, Payment } from '../types'
import { bookingUrls } from './data'

type Kind = Payment['kind']
type Method = Payment['method']

/** Payments of one booking. Deleting one is for the centre leader only. */
export default function Payments({ booking, onChange }: { booking: Booking; onChange: () => void }) {
  const { base, isLeader } = useCentre()
  const url = `${bookingUrls(base).one(booking.id)}/payments`
  const firstKind: Kind = booking.payments.some((p) => p.kind === 'DEPOSIT') ? 'BALANCE' : 'DEPOSIT'
  const [kind, setKind] = useState<Kind>(firstKind)
  const [method, setMethod] = useState<Method>('EBANKING')
  const [amount, setAmount] = useState('')
  const [receiptNo, setReceiptNo] = useState('')
  const [paidOn, setPaidOn] = useState(today())
  const [note, setNote] = useState('')
  const action = useAction()

  const add = async (e: FormEvent) => {
    e.preventDefault()
    const body = { kind, method, amount: numberOrNull(amount), receiptNo: orNull(receiptNo), paidOn, note: orNull(note) }
    if (await action.run(() => put(`${url}/${newId()}`, body))) {
      setAmount('')
      setReceiptNo('')
      setNote('')
      setKind('BALANCE')
      onChange()
    }
  }
  const remove = async (p: Payment) => {
    if (!confirm(el.payments.confirmDelete)) return
    if (await action.run(() => del(`${url}/${p.id}`).then(() => true))) onChange()
  }

  return (
    <section className="sub-block">
      <h2>{el.payments.title}</h2>
      {booking.payments.length === 0 ? (
        <p className="help">{el.payments.empty}</p>
      ) : (
        <ul className="entries">
          {booking.payments.map((p) => (
            <li key={p.id}>
              <span>
                <b>{formatMoney(p.kind === 'REFUND' ? -p.amount : p.amount)}</b> {el.payments.kinds[p.kind]}
                <small>
                  {formatDate(p.paidOn)}, {el.payments.methods[p.method]}
                  {p.receiptNo && <>, {`${el.payments.receiptNo} ${p.receiptNo}`}</>}
                  {p.note && <>, {p.note}</>}
                </small>
              </span>
              {isLeader && (
                <button className="quiet danger" disabled={action.busy} onClick={() => remove(p)}>
                  {el.common.remove}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      <form className="form compact" onSubmit={add}>
        <div className="row">
          <label>
            {el.payments.kind}
            <select value={kind} onChange={(e) => setKind(e.target.value as Kind)}>
              {(Object.keys(el.payments.kinds) as Kind[]).map((k) => (
                <option key={k} value={k}>
                  {el.payments.kinds[k]}
                </option>
              ))}
            </select>
          </label>
          <label>
            {el.payments.amount}
            <input required inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </label>
          <label>
            {el.payments.method}
            <select value={method} onChange={(e) => setMethod(e.target.value as Method)}>
              {(Object.keys(el.payments.methods) as Method[]).map((m) => (
                <option key={m} value={m}>
                  {el.payments.methods[m]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="row">
          <label>
            {el.payments.receiptNo}
            <input value={receiptNo} onChange={(e) => setReceiptNo(e.target.value)} />
          </label>
          <label>
            {el.payments.paidOn}
            <input type="date" required value={paidOn} onChange={(e) => setPaidOn(e.target.value)} />
          </label>
          <label>
            {el.payments.note}
            <input value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
        </div>
        {action.error && <p className="notice error">{action.error}</p>}
        <div className="actions">
          <button type="submit" disabled={action.busy}>
            {el.payments.add}
          </button>
        </div>
      </form>
    </section>
  )
}
