import { useEffect, useState, type FormEvent } from 'react'
import { useCentre } from '../App'
import { del, newId, post, put } from '../api'
import { el, formatMoney } from '../el'
import { decimalText, numberOrNull, orNull, useAction, useRemote } from '../remote'
import type { Fee, FeeBasis, Member, Membership, Role, Season, Space, SpaceKind } from '../types'

export default function SettingsPage() {
  return (
    <>
      <h1>{el.settings.title}</h1>
      <Contact />
      <Access />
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

// ---- who may sign in ----

function Access() {
  const { base, isLeader, me } = useCentre()
  const { data: members, error, reload } = useRemote<Member[]>(`${base}/members`)
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<Role>('CO_MANAGER')
  const action = useAction()

  const grant = async (e: FormEvent) => {
    e.preventDefault()
    const added = await action.run(() => post<Member>(`${base}/members`, { email, role }))
    if (added) {
      setEmail('')
      reload()
    }
  }
  const revoke = async (m: Member) => {
    if ((await action.run(() => del(`${base}/members/${m.userId}`).then(() => true))) === true) reload()
  }

  return (
    <section className="settings-block">
      <h2>{el.settings.access}</h2>
      <p className="help">{el.settings.accessHelp}</p>
      {error && <p className="notice error">{error}</p>}
      <ul className="plain-list members">
        {(members ?? []).map((m) => {
          const self = m.userId === me.id
          const named = m.displayName.toLowerCase() !== m.email
          return (
            <li key={m.userId}>
              <div>
                <strong>
                  {named ? m.displayName : m.email} {self && <small>{el.settings.you}</small>}
                </strong>
                <small>{named ? m.email : el.settings.notSignedInYet}</small>
              </div>
              <span className="tag">{el.settings.roles[m.role]}</span>
              {isLeader && !self && (
                <button className="quiet danger" disabled={action.busy} onClick={() => revoke(m)}>
                  {el.settings.revoke}
                </button>
              )}
            </li>
          )
        })}
      </ul>
      {isLeader && (
        <form className="setting-row" onSubmit={grant}>
          <fieldset disabled={action.busy}>
            <label>
              {el.settings.accessEmail}
              <input
                type="email"
                required
                autoComplete="off"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="onoma@gmail.com"
              />
            </label>
            <label>
              {el.settings.accessRole}
              <select value={role} onChange={(e) => setRole(e.target.value as Role)}>
                <option value="CO_MANAGER">{el.settings.roles.CO_MANAGER}</option>
                <option value="LEADER">{el.settings.roles.LEADER}</option>
              </select>
            </label>
            <button className="primary" type="submit">
              {el.settings.grant}
            </button>
          </fieldset>
        </form>
      )}
      {action.error && <p className="notice error">{action.error}</p>}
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
