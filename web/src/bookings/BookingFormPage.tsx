import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useCentre } from '../App'
import { newId, put } from '../api'
import { el } from '../el'
import { decimalText, numberOrNull, orNull, useAction, useRemote } from '../remote'
import type { Booking, BookingInput, Branch, Fee, Space, StayType } from '../types'
import { BRANCHES, bookingUrls, daysOf, emptyBooking, feeTotal, isEditable, toInput } from './data'

/** Staff type in the group's application (T19 Annex 3), and later the arrival figures (Annex 5). */
export default function BookingFormPage() {
  const { id } = useParams()
  const isNew = !id
  const { base } = useCentre()
  const navigate = useNavigate()
  const urls = bookingUrls(base)
  const existing = useRemote<Booking>(isNew ? null : urls.one(id))
  const { data: spaces } = useRemote<Space[]>(urls.spaces)
  const { data: fees } = useRemote<Fee[]>(urls.fees)
  const [noFees, setNoFees] = useState(false)
  const [form, setForm] = useState<BookingInput | null>(isNew ? emptyBooking() : null)
  const [bookingId] = useState(() => id ?? newId())
  // Kept as typed ("132,50") and turned into a number only when saving.
  const [expectedText, setExpectedText] = useState('')
  const save = useAction()

  useEffect(() => {
    if (existing.data && !form) {
      setForm(toInput(existing.data))
      setExpectedText(decimalText(existing.data.expectedTotal))
    }
  }, [existing.data, form])

  if (existing.error) return <p className="notice error">{existing.error}</p>
  if (existing.missing) return <p className="notice error">{el.errors.notFound}</p>
  if (!form) return <p className="notice">{el.common.loading}</p>
  if (existing.data && !isEditable(existing.data)) return <p className="notice">{el.errors.bookingLocked}</p>

  const set = (patch: Partial<BookingInput>) => setForm({ ...form, ...patch })
  const text = (key: keyof BookingInput, value: string, nullable = true) =>
    set({ [key]: nullable ? orNull(value) : value } as Partial<BookingInput>)
  const count = (value: string) => Math.max(0, Math.floor(Number(value) || 0))

  const headcount = (branch: Branch) => form.headcounts.find((h) => h.branch === branch) ?? { branch, men: 0, women: 0 }
  const setHeadcount = (branch: Branch, patch: { men?: number; women?: number }) => {
    const next = { ...headcount(branch), ...patch }
    const rest = form.headcounts.filter((h) => h.branch !== branch)
    set({ headcounts: next.men || next.women ? [...rest, next] : rest })
  }
  const toggleSpace = (spaceId: string, on: boolean) =>
    set({ spaceIds: on ? [...form.spaceIds, spaceId] : form.spaceIds.filter((s) => s !== spaceId) })

  const compute = () => {
    const active = (fees ?? []).filter((f) => f.active)
    setNoFees(active.length === 0)
    if (active.length) setExpectedText(decimalText(feeTotal(active, form)))
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const body: BookingInput = {
      ...form,
      applicantName: form.applicantName.trim(),
      unitName: form.unitName.trim(),
      leaderName: form.leaderName.trim(),
      expectedTotal: numberOrNull(expectedText),
      headcounts: BRANCHES.map(headcount).filter((h) => h.men || h.women),
    }
    if (await save.run(() => put(urls.one(bookingId), body))) navigate(`/bookings/${bookingId}`)
  }

  const activeSpaces = (spaces ?? []).filter((s) => s.active || form.spaceIds.includes(s.id))
  const totals = BRANCHES.map(headcount).reduce((t, h) => ({ men: t.men + h.men, women: t.women + h.women }), {
    men: 0,
    women: 0,
  })

  return (
    <>
      <p className="crumb">
        {isNew ? (
          <Link to="/bookings">{el.bookings.title}</Link>
        ) : (
          <Link to={`/bookings/${bookingId}`}>{existing.data?.unitName}</Link>
        )}
      </p>
      <h1>{isNew ? el.bookingForm.newTitle : el.bookingForm.editTitle}</h1>

      <form className="form booking-form" onSubmit={submit}>
        <Section title={el.bookingForm.applicationSection}>
          <div className="row">
            <label>
              {el.bookingForm.requestedOn}
              <input type="date" required value={form.requestedOn} onChange={(e) => set({ requestedOn: e.target.value })} />
            </label>
            <label>
              {el.bookingForm.unitName}
              <input required value={form.unitName} onChange={(e) => set({ unitName: e.target.value })} />
            </label>
            <label>
              {el.bookingForm.regionalOffice}
              <input value={form.regionalOffice ?? ''} onChange={(e) => text('regionalOffice', e.target.value)} />
            </label>
          </div>
          <div className="row">
            <label>
              {el.bookingForm.applicantName}
              <input required value={form.applicantName} onChange={(e) => set({ applicantName: e.target.value })} />
            </label>
            <label>
              {el.bookingForm.applicantRole}
              <input value={form.applicantRole ?? ''} onChange={(e) => text('applicantRole', e.target.value)} />
            </label>
          </div>
          <label>
            {el.bookingForm.purpose}
            <input
              value={form.purpose ?? ''}
              placeholder={el.bookingForm.purposeHint}
              onChange={(e) => text('purpose', e.target.value)}
            />
          </label>
          <label className="check">
            <input type="checkbox" checked={form.priority} onChange={(e) => set({ priority: e.target.checked })} />
            {el.bookingForm.priority}
          </label>
          <div className="row">
            <label>
              {el.bookingForm.arrival}
              <input type="date" required value={form.arrival} onChange={(e) => set({ arrival: e.target.value })} />
            </label>
            <label>
              {el.bookingForm.departure}
              <input
                type="date"
                required
                min={form.arrival}
                value={form.departure}
                onChange={(e) => set({ departure: e.target.value })}
              />
            </label>
            <label>
              {el.bookingForm.stayType}
              <select value={form.stayType} onChange={(e) => set({ stayType: e.target.value as StayType })}>
                {(Object.keys(el.stayType) as StayType[]).map((t) => (
                  <option key={t} value={t}>
                    {el.stayType[t]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {form.departure >= form.arrival && <p className="help">{el.bookingForm.days(daysOf(form.arrival, form.departure))}</p>}
          <div className="row">
            <label>
              {el.bookingForm.minors}
              <input type="number" min={0} value={form.minors} onChange={(e) => set({ minors: count(e.target.value) })} />
            </label>
            <label>
              {el.bookingForm.adults}
              <input type="number" min={0} value={form.adults} onChange={(e) => set({ adults: count(e.target.value) })} />
            </label>
          </div>
          <fieldset className="choices">
            <legend>{el.bookingForm.wants}</legend>
            {(['wantsPlateau', 'wantsDorm', 'wantsKitchen', 'wantsTents'] as const).map((k) => (
              <label key={k} className="check">
                <input type="checkbox" checked={form[k]} onChange={(e) => set({ [k]: e.target.checked })} />
                {el.bookingForm[k]}
              </label>
            ))}
          </fieldset>
          <label>
            {el.bookingForm.otherMaterial}
            <input value={form.otherMaterial ?? ''} onChange={(e) => text('otherMaterial', e.target.value)} />
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={form.rulesAccepted}
              onChange={(e) => set({ rulesAccepted: e.target.checked })}
            />
            {el.bookingForm.rulesAccepted}
          </label>
        </Section>

        <Section title={el.bookingForm.leaderSection}>
          <div className="row">
            <label>
              {el.bookingForm.leaderName}
              <input required value={form.leaderName} onChange={(e) => set({ leaderName: e.target.value })} />
            </label>
            <label>
              {el.bookingForm.leaderPhone}
              <input type="tel" value={form.leaderPhone ?? ''} onChange={(e) => text('leaderPhone', e.target.value)} />
            </label>
            <label>
              {el.bookingForm.leaderEmail}
              <input type="email" value={form.leaderEmail ?? ''} onChange={(e) => text('leaderEmail', e.target.value)} />
            </label>
          </div>
        </Section>

        <Section title={el.bookingForm.centreSection}>
          <fieldset className="choices">
            <legend>{el.bookingForm.spaces}</legend>
            {spaces && activeSpaces.length === 0 && <p className="help">{el.bookings.noSpaces}</p>}
            {activeSpaces.map((s) => (
              <label key={s.id} className="check">
                <input
                  type="checkbox"
                  checked={form.spaceIds.includes(s.id)}
                  onChange={(e) => toggleSpace(s.id, e.target.checked)}
                />
                {s.name}
              </label>
            ))}
          </fieldset>
          <div className="row">
            <label>
              {el.bookingForm.expectedTotal}
              <input
                inputMode="decimal"
                value={expectedText}
                onChange={(e) => setExpectedText(e.target.value)}
              />
            </label>
            <label>
              {el.bookingForm.fireDrillOn}
              <input type="date" value={form.fireDrillOn ?? ''} onChange={(e) => text('fireDrillOn', e.target.value)} />
            </label>
          </div>
          <div className="actions">
            <button type="button" onClick={compute} disabled={!fees}>
              {el.bookingForm.computeTotal}
            </button>
          </div>
          {noFees && <p className="notice warn">{el.bookingForm.computeNoFees}</p>}
          <p className="help">{el.bookingForm.expectedTotalHelp}</p>
        </Section>

        <Section title={el.bookingForm.headcountSection}>
          <p className="help">{el.bookingForm.headcountHelp}</p>
          <div className="table-wrap">
            <table className="headcount">
              <thead>
                <tr>
                  <th />
                  <th>{el.bookingForm.men}</th>
                  <th>{el.bookingForm.women}</th>
                </tr>
              </thead>
              <tbody>
                {BRANCHES.map((b) => (
                  <tr key={b}>
                    <th>{el.branch[b]}</th>
                    <td>
                      <input
                        type="number"
                        min={0}
                        value={headcount(b).men}
                        aria-label={`${el.branch[b]}, ${el.bookingForm.men}`}
                        onChange={(e) => setHeadcount(b, { men: count(e.target.value) })}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        min={0}
                        value={headcount(b).women}
                        aria-label={`${el.branch[b]}, ${el.bookingForm.women}`}
                        onChange={(e) => setHeadcount(b, { women: count(e.target.value) })}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th>{el.bookingForm.total}</th>
                  <td>{totals.men}</td>
                  <td>{totals.women}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </Section>

        {save.error && <p className="notice error">{save.error}</p>}
        <div className="actions">
          <button className="primary" type="submit" disabled={save.busy}>
            {el.bookingForm.save}
          </button>
          <Link className="button" to={isNew ? '/bookings' : `/bookings/${bookingId}`}>
            {el.common.cancel}
          </Link>
        </div>
      </form>
    </>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="form-section">
      <h2>{title}</h2>
      {children}
    </section>
  )
}
