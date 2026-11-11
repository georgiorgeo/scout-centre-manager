import { useEffect, useState, type FormEvent } from 'react'
import { useCentre } from '../App'
import { newId, put } from '../api'
import { el, formatMoney } from '../el'
import { decimalText, numberOrNull, orNull, useAction, useRemote } from '../remote'
import type { Fee, FeeBasis, Membership, Season, Space, SpaceKind } from '../types'

export default function SettingsPage() {
  return (
    <>
      <h1>{el.settings.title}</h1>
      <Contact />
      <Spaces />
      <Fees />
      <SeasonChecks />
    </>
  )
}

// ---- contact ----

function Contact() {
  const { base, centre, isLeader, updateCentre } = useCentre()
  const [phone, setPhone] = useState(centre.contactPhone ?? '')
  const [email, setEmail] = useState(centre.contactEmail ?? '')
  const { busy, error, run } = useAction()
  const changed = phone !== (centre.contactPhone ?? '') || email !== (centre.contactEmail ?? '')

  const save = async (e: FormEvent) => {
    e.preventDefault()
    const updated = await run(() =>
      put<Membership>(`${base}/contact`, { contactPhone: orNull(phone), contactEmail: orNull(email) }),
    )
    if (updated) updateCentre(updated)
  }

  return (
    <section className="settings-block">
      <h2>{el.settings.contact}</h2>
      <p className="help">{el.settings.contactHelp}</p>
      {!isLeader ? (
        centre.contactPhone || centre.contactEmail ? (
          <p>{[centre.contactPhone, centre.contactEmail].filter(Boolean).join(', ')}</p>
        ) : (
          <p className="notice">{el.settings.contactMissing}</p>
        )
      ) : (
        <form className="setting-row" onSubmit={save}>
          <fieldset disabled={busy}>
            <label>
              {el.settings.contactPhone}
              <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </label>
            <label>
              {el.settings.contactEmail}
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <button className="primary" type="submit" disabled={!changed}>
              {el.common.save}
            </button>
          </fieldset>
          {error && <p className="notice error">{error}</p>}
        </form>
      )}
    </section>
  )
}

// ---- spaces ----

function Spaces() {
  const { base, isLeader } = useCentre()
  const { data: spaces, error, reload } = useRemote<Space[]>(`${base}/spaces`)
  const [drafts, setDrafts] = useState<Space[]>([])

  const add = () =>
    setDrafts([...drafts, { id: newId(), name: '', kind: 'PLATEAU', capacity: null, active: true }])
  const saved = (id: string) => {
    setDrafts(drafts.filter((d) => d.id !== id))
    reload()
  }

  return (
    <section className="settings-block">
      <h2>{el.settings.spaces}</h2>
      <p className="help">{el.settings.spacesHelp}</p>
      {error && <p className="notice error">{error}</p>}
      {spaces && spaces.length === 0 && drafts.length === 0 && <p className="notice">{el.settings.noSpaces}</p>}
      {[...(spaces ?? []), ...drafts].map((s) => (
        <SpaceRow key={s.id} space={s} editable={isLeader} onSaved={() => saved(s.id)} />
      ))}
      {isLeader ? (
        <button onClick={add}>{el.settings.addSpace}</button>
      ) : (
        <p className="help">{el.common.leaderOnly}</p>
      )}
    </section>
  )
}

function SpaceRow({ space, editable, onSaved }: { space: Space; editable: boolean; onSaved: () => void }) {
  const { base } = useCentre()
  const [name, setName] = useState(space.name)
  const [kind, setKind] = useState<SpaceKind>(space.kind)
  const [capacity, setCapacity] = useState(space.capacity == null ? '' : String(space.capacity))
  const [active, setActive] = useState(space.active)
  const { busy, error, run } = useAction()

  const save = async () => {
    const body = { name: name.trim(), kind, capacity: numberOrNull(capacity), active }
    if (await run(() => put(`${base}/spaces/${space.id}`, body))) onSaved()
  }

  return (
    <form
      className="setting-row"
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
    >
      <fieldset disabled={!editable || busy}>
        <label>
          {el.settings.spaceName}
          <input required value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          {el.settings.spaceKind}
          <select value={kind} onChange={(e) => setKind(e.target.value as SpaceKind)}>
            {(Object.keys(el.spaceKind) as SpaceKind[]).map((k) => (
              <option key={k} value={k}>
                {el.spaceKind[k]}
              </option>
            ))}
          </select>
        </label>
        <label>
          {el.settings.capacity}
          <input inputMode="numeric" value={capacity} onChange={(e) => setCapacity(e.target.value)} />
        </label>
        <label className="check">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
          {el.settings.active}
        </label>
        {editable && (
          <button className="primary" type="submit">
            {el.common.save}
          </button>
        )}
      </fieldset>
      {error && <p className="notice error">{error}</p>}
    </form>
  )
}

// ---- fees ----

function Fees() {
  const { base, isLeader } = useCentre()
  const { data: fees, error, reload } = useRemote<Fee[]>(`${base}/fees`)
  const [drafts, setDrafts] = useState<Fee[]>([])

  const add = () =>
    setDrafts([...drafts, { id: newId(), name: '', basis: 'PER_PERSON_NIGHT', amount: 0, active: true }])
  const saved = (id: string) => {
    setDrafts(drafts.filter((d) => d.id !== id))
    reload()
  }

  return (
    <section className="settings-block">
      <h2>{el.settings.fees}</h2>
      <p className="help">{el.settings.feesHelp}</p>
      {error && <p className="notice error">{error}</p>}
      {fees && fees.length === 0 && drafts.length === 0 && <p className="notice">{el.settings.noFees}</p>}
      {!isLeader && (fees ?? []).length > 0 && (
        <ul className="plain-list">
          {(fees ?? []).map((f) => (
            <li key={f.id} className="plain-row">
              <span>{f.name}</span>
              <span>
                {formatMoney(f.amount)} {el.feeBasis[f.basis]}
              </span>
            </li>
          ))}
        </ul>
      )}
      {isLeader &&
        [...(fees ?? []), ...drafts].map((f) => <FeeRow key={f.id} fee={f} onSaved={() => saved(f.id)} />)}
      {isLeader && <button onClick={add}>{el.settings.addFee}</button>}
    </section>
  )
}

function FeeRow({ fee, onSaved }: { fee: Fee; onSaved: () => void }) {
  const { base } = useCentre()
  const [name, setName] = useState(fee.name)
  const [basis, setBasis] = useState<FeeBasis>(fee.basis)
  const [amount, setAmount] = useState(decimalText(fee.amount))
  const [active, setActive] = useState(fee.active)
  const { busy, error, run } = useAction()

  const save = async () => {
    const body = { name: name.trim(), basis, amount: numberOrNull(amount) ?? 0, active }
    if (await run(() => put(`${base}/fees/${fee.id}`, body))) onSaved()
  }

  return (
    <form
      className="setting-row"
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
    >
      <fieldset disabled={busy}>
        <label>
          {el.settings.feeName}
          <input required value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          {el.settings.feeBasis}
          <select value={basis} onChange={(e) => setBasis(e.target.value as FeeBasis)}>
            {(Object.keys(el.feeBasis) as FeeBasis[]).map((b) => (
              <option key={b} value={b}>
                {el.feeBasis[b]}
              </option>
            ))}
          </select>
        </label>
        <label>
          {el.settings.amount}
          <input required inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </label>
        <label className="check">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
          {el.settings.active}
        </label>
        <button className="primary" type="submit">
          {el.common.save}
        </button>
      </fieldset>
      {error && <p className="notice error">{error}</p>}
    </form>
  )
}

// ---- season checks ----

function SeasonChecks() {
  const { base } = useCentre()
  const [year, setYear] = useState(new Date().getFullYear())
  const { data: season, error } = useRemote<Season>(`${base}/seasons/${year}`)
  const [police, setPolice] = useState('')
  const [plan, setPlan] = useState('')
  const action = useAction()
  const [savedAt, setSavedAt] = useState<number | null>(null)

  useEffect(() => {
    setPolice(season?.policeNotifiedOn ?? '')
    setPlan(season?.evacuationPlanReviewedOn ?? '')
    setSavedAt(null)
  }, [season])

  const save = async () => {
    const body = { policeNotifiedOn: orNull(police), evacuationPlanReviewedOn: orNull(plan) }
    if (await action.run(() => put(`${base}/seasons/${year}`, body))) setSavedAt(Date.now())
  }

  return (
    <section className="settings-block">
      <h2>{el.settings.season}</h2>
      <p className="help">{el.settings.seasonHelp}</p>
      {error && <p className="notice error">{error}</p>}
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <div className="row">
          <label>
            {el.settings.year}
            <input
              type="number"
              value={year}
              onChange={(e) => e.target.value && setYear(Number(e.target.value))}
            />
          </label>
          <label>
            {el.settings.policeNotifiedOn}
            <input type="date" value={police} onChange={(e) => setPolice(e.target.value)} />
          </label>
          <label>
            {el.settings.evacuationPlanReviewedOn}
            <input type="date" value={plan} onChange={(e) => setPlan(e.target.value)} />
          </label>
        </div>
        <div className="actions">
          <button className="primary" type="submit" disabled={action.busy}>
            {el.common.save}
          </button>
          {savedAt && <span className="saved">{el.common.saved}</span>}
        </div>
        {action.error && <p className="notice error">{action.error}</p>}
      </form>
    </section>
  )
}
