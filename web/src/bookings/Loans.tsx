import { useState, type FormEvent } from 'react'
import { useCentre } from '../App'
import { newId, put, today } from '../api'
import { el, formatDate, formatNumber } from '../el'
import { numberOrNull, orNull, useAction, useRemote } from '../remote'
import type { Booking, Item, Loan } from '../types'
import { bookingUrls } from './data'

/** Equipment lent to the group (T19 Annex 1 §5, §9): checked on return, losses noted. */
export default function Loans({ booking, onChange }: { booking: Booking; onChange: () => void }) {
  const { base } = useCentre()
  const url = `${bookingUrls(base).one(booking.id)}/loans`
  const { data: items } = useRemote<Item[]>(`${base}/inventory/items`)
  const lendable = (items ?? []).filter((i) => i.lendable && !i.archived)
  const [itemId, setItemId] = useState('')
  const [quantity, setQuantity] = useState('')
  const [lentOn, setLentOn] = useState(booking.arrival < today() ? booking.arrival : today())
  const action = useAction()

  const add = async (e: FormEvent) => {
    e.preventDefault()
    const chosen = itemId || lendable[0]?.id
    if (!chosen) return
    const body = { itemId: chosen, quantityOut: numberOrNull(quantity), quantityReturned: null, lentOn, returnedOn: null, note: null }
    if (await action.run(() => put(`${url}/${newId()}`, body))) {
      setQuantity('')
      onChange()
    }
  }

  return (
    <section className="sub-block">
      <h2>{el.loans.title}</h2>
      <p className="help">{el.loans.help}</p>
      {booking.loans.length === 0 ? (
        <p className="help">{el.loans.empty}</p>
      ) : (
        <ul className="entries">
          {booking.loans.map((l) => (
            <LoanRow key={l.id} loan={l} url={`${url}/${l.id}`} onChange={onChange} />
          ))}
        </ul>
      )}

      {items && lendable.length === 0 ? (
        <p className="notice">{el.loans.noLendable}</p>
      ) : (
        <form className="form compact" onSubmit={add}>
          <div className="row">
            <label>
              {el.loans.item}
              <select value={itemId || lendable[0]?.id || ''} onChange={(e) => setItemId(e.target.value)}>
                {lendable.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {el.loans.quantityOut}
              <input required inputMode="decimal" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
            </label>
            <label>
              {el.loans.lentOn}
              <input type="date" required value={lentOn} onChange={(e) => setLentOn(e.target.value)} />
            </label>
          </div>
          {action.error && <p className="notice error">{action.error}</p>}
          <div className="actions">
            <button type="submit" disabled={action.busy}>
              {el.loans.add}
            </button>
          </div>
        </form>
      )}
    </section>
  )
}

function LoanRow({ loan, url, onChange }: { loan: Loan; url: string; onChange: () => void }) {
  const [open, setOpen] = useState(false)
  const [returned, setReturned] = useState(String(loan.quantityReturned ?? loan.quantityOut))
  const [returnedOn, setReturnedOn] = useState(loan.returnedOn ?? today())
  const [note, setNote] = useState(loan.note ?? '')
  const action = useAction()

  const save = async (e: FormEvent) => {
    e.preventDefault()
    const body = {
      itemId: loan.itemId,
      quantityOut: loan.quantityOut,
      quantityReturned: numberOrNull(returned),
      lentOn: loan.lentOn,
      returnedOn: orNull(returnedOn),
      note: orNull(note),
    }
    if (await action.run(() => put(url, body))) {
      setOpen(false)
      onChange()
    }
  }

  const short = loan.quantityReturned != null ? loan.quantityOut - loan.quantityReturned : 0

  return (
    <li className={open ? 'open' : undefined}>
      <span>
        <b>{formatNumber(loan.quantityOut)}</b> {loan.itemName}
        <small>
          {formatDate(loan.lentOn)}
          {loan.returnedOn ? (
            <>
              {' – '}
              {formatDate(loan.returnedOn)}, {el.loans.returned} {formatNumber(loan.quantityReturned)}
            </>
          ) : (
            <>, {el.loans.outstanding}</>
          )}
          {short > 0 && <strong className="short">, {el.loans.missing(formatNumber(short))}</strong>}
          {loan.note && <>, {loan.note}</>}
        </small>
      </span>
      {!open && (
        <button className="quiet" onClick={() => setOpen(true)}>
          {el.loans.recordReturn}
        </button>
      )}
      {open && (
        <form className="return-form" onSubmit={save}>
          <div className="row">
            <label>
              {el.loans.returned}
              <input required inputMode="decimal" value={returned} onChange={(e) => setReturned(e.target.value)} />
            </label>
            <label>
              {el.loans.returnedOn}
              <input type="date" required value={returnedOn} onChange={(e) => setReturnedOn(e.target.value)} />
            </label>
            <label>
              {el.loans.note}
              <input value={note} onChange={(e) => setNote(e.target.value)} />
            </label>
          </div>
          {action.error && <p className="notice error">{action.error}</p>}
          <div className="actions">
            <button className="primary" type="submit" disabled={action.busy}>
              {el.common.save}
            </button>
            <button type="button" onClick={() => setOpen(false)}>
              {el.common.cancel}
            </button>
          </div>
        </form>
      )}
    </li>
  )
}
