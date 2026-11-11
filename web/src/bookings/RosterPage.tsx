import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useCentre } from '../App'
import { del, newId, put } from '../api'
import { el, formatDate } from '../el'
import { orNull, useAction, useRemote } from '../remote'
import type { Booking, Participant } from '../types'
import { bookingUrls } from './data'

type Draft = Omit<Participant, 'id'>

/** The arrival roster. It holds minors' personal data, so it is never kept on the device. */
export default function RosterPage() {
  const { id = '' } = useParams()
  const { base, isLeader } = useCentre()
  const bookingUrl = bookingUrls(base).one(id)
  const url = `${bookingUrl}/participants`
  const { data: booking } = useRemote<Booking>(bookingUrl)
  const { data: people, error, loading, reload } = useRemote<Participant[]>(url)
  const blank = (): Draft => ({
    fullName: '',
    sepMemberNo: null,
    minor: true,
    guardianNames: null,
    guardianPhone: null,
    arrivedOn: booking?.arrival ?? null,
    departedOn: null,
  })
  const [draft, setDraft] = useState<Draft | null>(null)
  const form = draft ?? blank()
  const set = (patch: Partial<Draft>) => setDraft({ ...form, ...patch })
  const action = useAction()

  const save = async (person: Draft & { id?: string }) => {
    const body: Draft = {
      fullName: person.fullName.trim(),
      sepMemberNo: orNull(person.sepMemberNo),
      minor: person.minor,
      guardianNames: person.minor ? orNull(person.guardianNames) : null,
      guardianPhone: person.minor ? orNull(person.guardianPhone) : null,
      arrivedOn: orNull(person.arrivedOn),
      departedOn: orNull(person.departedOn),
    }
    return action.run(() => put(`${url}/${person.id ?? newId()}`, body))
  }
  const add = async (e: FormEvent) => {
    e.preventDefault()
    if (await save(form)) {
      setDraft(null)
      reload()
    }
  }
  const remove = async (p: Participant) => {
    if (!confirm(el.roster.confirmDelete(p.fullName))) return
    if (await action.run(() => del(`${url}/${p.id}`).then(() => true))) reload()
  }
  const removeAll = async () => {
    if (!confirm(el.roster.confirmDeleteAll)) return
    if (await action.run(() => del(url).then(() => true))) reload()
  }
  const setDeparture = async (p: Participant, departedOn: string) => {
    if (await save({ ...p, departedOn })) reload()
  }

  const minors = (people ?? []).filter((p) => p.minor).length

  return (
    <>
      <p className="crumb">
        <Link to={`/bookings/${id}`}>{booking?.unitName ?? el.bookings.title}</Link>
      </p>
      <h1>{el.roster.title}</h1>
      <p className="help">{el.roster.help}</p>
      <p className="notice warn">{el.roster.privacy}</p>
      {error && <p className="notice error">{error}</p>}
      {loading && !people && <p className="notice">{el.common.loading}</p>}

      {people && (
        <>
          <p>{people.length === 0 ? el.roster.empty : el.roster.count(people.length, minors)}</p>
          {people.length > 0 && (
            <div className="table-wrap">
              <table className="roster">
                <thead>
                  <tr>
                    <th>{el.roster.fullName}</th>
                    <th>{el.roster.sepMemberNo}</th>
                    <th>{el.roster.guardianNames}</th>
                    <th>{el.roster.guardianPhone}</th>
                    <th>{el.roster.arrivedOn}</th>
                    <th>{el.roster.departedOn}</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {people.map((p) => (
                    <tr key={p.id}>
                      <td>
                        {p.fullName}
                        {p.minor && <small>{el.roster.minor}</small>}
                      </td>
                      <td>{p.sepMemberNo}</td>
                      <td>{p.guardianNames}</td>
                      <td>{p.guardianPhone && <a href={`tel:${p.guardianPhone}`}>{p.guardianPhone}</a>}</td>
                      <td>{formatDate(p.arrivedOn)}</td>
                      <td>
                        <input
                          type="date"
                          value={p.departedOn ?? ''}
                          aria-label={`${el.roster.departedOn}: ${p.fullName}`}
                          onChange={(e) => setDeparture(p, e.target.value)}
                        />
                      </td>
                      <td>
                        <button className="quiet danger" disabled={action.busy} onClick={() => remove(p)}>
                          {el.common.remove}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      <form className="form" onSubmit={add}>
        <h2>{el.roster.add}</h2>
        <div className="row">
          <label>
            {el.roster.fullName}
            <input required value={form.fullName} onChange={(e) => set({ fullName: e.target.value })} />
          </label>
          <label>
            {el.roster.sepMemberNo}
            <input value={form.sepMemberNo ?? ''} onChange={(e) => set({ sepMemberNo: e.target.value })} />
          </label>
        </div>
        <label className="check">
          <input type="checkbox" checked={form.minor} onChange={(e) => set({ minor: e.target.checked })} />
          {el.roster.minor}
        </label>
        {form.minor && (
          <div className="row">
            <label>
              {el.roster.guardianNames}
              <input value={form.guardianNames ?? ''} onChange={(e) => set({ guardianNames: e.target.value })} />
            </label>
            <label>
              {el.roster.guardianPhone}
              <input type="tel" value={form.guardianPhone ?? ''} onChange={(e) => set({ guardianPhone: e.target.value })} />
            </label>
          </div>
        )}
        <div className="row">
          <label>
            {el.roster.arrivedOn}
            <input type="date" value={form.arrivedOn ?? ''} onChange={(e) => set({ arrivedOn: e.target.value })} />
          </label>
          <label>
            {el.roster.departedOn}
            <input type="date" value={form.departedOn ?? ''} onChange={(e) => set({ departedOn: e.target.value })} />
          </label>
        </div>
        {action.error && <p className="notice error">{action.error}</p>}
        <div className="actions">
          <button className="primary" type="submit" disabled={action.busy}>
            {el.roster.add}
          </button>
        </div>
      </form>

      {isLeader && people && people.length > 0 && (
        <p>
          <button className="danger" disabled={action.busy} onClick={removeAll}>
            {el.roster.deleteAll}
          </button>
        </p>
      )}
    </>
  )
}
