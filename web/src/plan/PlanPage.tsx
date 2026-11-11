import { useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useCentre } from '../App'
import { del, get, newId, post, put } from '../api'
import { el, formatDate, formatMoney } from '../el'
import { numberOrNull, orNull, useAction, useRemote } from '../remote'
import type { LineCategory, LineKind, Plan, PlanLine } from '../types'

const INCOME_CATEGORIES: LineCategory[] = ['BOOKINGS', 'GRANT', 'OTHER']
const EXPENSE_CATEGORIES: LineCategory[] = ['MAINTENANCE', 'EQUIPMENT', 'OPERATING', 'OTHER']

/** The yearly maintenance plan and budget (T19 Part 4 §2). */
export default function PlanPage() {
  const { base, isLeader } = useCentre()
  const [params, setParams] = useSearchParams()
  const year = Number(params.get('year')) || new Date().getFullYear()
  const url = `${base}/plans/${year}`
  const { data: plan, setData, missing, error, loading } = useRemote<Plan>(url)
  const action = useAction()

  const start = async () => {
    const created = await action.run(() => put<Plan>(url, { notes: null }))
    if (created) setData(created)
  }
  const setApproved = async (approved: boolean) => {
    if (approved && !confirm(el.plan.confirmApprove)) return
    const updated = await action.run(() => post<Plan>(`${url}/${approved ? 'approve' : 'reopen'}`))
    if (updated) setData(updated)
  }
  // Totals come from the server, so re-read the plan after any line changes.
  const refresh = async () => {
    const fresh = await action.run(() => get<Plan>(url))
    if (fresh) setData(fresh)
  }

  return (
    <>
      <div className="page-head">
        <h1>{el.plan.heading(year)}</h1>
        {plan && (
          <span className={`tag ${plan.status === 'APPROVED' ? 'status-approved' : 'status-requested'}`}>
            {plan.status === 'APPROVED' ? el.plan.approved : el.plan.draft}
          </span>
        )}
      </div>
      <div className="year-switch">
        <button className="quiet" onClick={() => setParams({ year: String(year - 1) })} aria-label={el.bookings.previousYear}>
          ‹
        </button>
        <strong>{year}</strong>
        <button className="quiet" onClick={() => setParams({ year: String(year + 1) })} aria-label={el.bookings.nextYear}>
          ›
        </button>
      </div>
      <p className="help">{el.plan.help}</p>

      {error && <p className="notice error">{error}</p>}
      {action.error && <p className="notice error">{action.error}</p>}
      {loading && !plan && !missing && <p className="notice">{el.common.loading}</p>}
      {missing && !plan && (
        <div className="empty">
          <p>{el.plan.missing(year)}</p>
          <button className="primary" disabled={action.busy} onClick={start}>
            {el.plan.start(year)}
          </button>
        </div>
      )}

      {plan && (
        <>
          <Summary plan={plan} />
          <Lines key={`i${year}`} plan={plan} kind="INCOME" url={url} onChange={refresh} />
          <Lines key={`e${year}`} plan={plan} kind="EXPENSE" url={url} onChange={refresh} />
          <Notes key={`n${year}`} plan={plan} url={url} onSaved={setData} />

          <div className="actions plan-actions">
            {plan.status === 'APPROVED' && plan.approvedAt && (
              <span className="help">{el.plan.approvedOn(formatDate(plan.approvedAt))}</span>
            )}
            {isLeader && plan.status === 'DRAFT' && (
              <button className="primary" disabled={action.busy} onClick={() => setApproved(true)}>
                {el.plan.approve}
              </button>
            )}
            {isLeader && plan.status === 'APPROVED' && (
              <button disabled={action.busy} onClick={() => setApproved(false)}>
                {el.plan.reopen}
              </button>
            )}
            {!isLeader && <span className="help">{el.common.leaderOnly}</span>}
          </div>
        </>
      )}
    </>
  )
}

function Summary({ plan }: { plan: Plan }) {
  const rows = [
    { label: el.plan.income, planned: plan.plannedIncome, actual: plan.actualIncome },
    { label: el.plan.expense, planned: plan.plannedExpense, actual: plan.actualExpense },
    {
      label: el.plan.balance,
      planned: plan.plannedIncome - plan.plannedExpense,
      actual: plan.actualIncome - plan.actualExpense,
    },
  ]
  return (
    <>
      <div className="table-wrap">
        <table className="plan-summary">
          <thead>
            <tr>
              <th />
              <th>{el.plan.planned}</th>
              <th>{el.plan.actual}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label}>
                <th>{r.label}</th>
                <td>{formatMoney(r.planned)}</td>
                <td>{formatMoney(r.actual)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="help">{el.plan.bookingsCheck(formatMoney(plan.recordedBookingIncome))}</p>
    </>
  )
}

function Lines({ plan, kind, url, onChange }: { plan: Plan; kind: LineKind; url: string; onChange: () => void }) {
  const [drafts, setDrafts] = useState<PlanLine[]>([])
  const lines = plan.lines.filter((l) => l.kind === kind)
  const categories = kind === 'INCOME' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES
  const approved = plan.status === 'APPROVED'

  const add = () =>
    setDrafts([
      ...drafts,
      {
        id: newId(),
        kind,
        category: categories[0],
        description: '',
        planned: 0,
        actual: null,
        sortOrder: Math.max(0, ...lines.map((l) => l.sortOrder), ...drafts.map((d) => d.sortOrder)) + 1,
      },
    ])
  const done = (id: string) => {
    setDrafts(drafts.filter((d) => d.id !== id))
    onChange()
  }

  return (
    <section className="sub-block">
      <h2>{kind === 'INCOME' ? el.plan.income : el.plan.expense}</h2>
      {lines.length === 0 && drafts.length === 0 && <p className="help">{el.plan.noLines}</p>}
      {[...lines, ...drafts].map((l) => (
        <LineRow
          key={l.id}
          line={l}
          categories={categories}
          approved={approved}
          isDraft={drafts.some((d) => d.id === l.id)}
          url={`${url}/lines/${l.id}`}
          onDone={() => done(l.id)}
        />
      ))}
      {!approved && <button onClick={add}>{kind === 'INCOME' ? el.plan.addIncome : el.plan.addExpense}</button>}
    </section>
  )
}

interface LineProps {
  line: PlanLine
  categories: LineCategory[]
  approved: boolean
  isDraft: boolean
  url: string
  onDone: () => void
}

function LineRow({ line, categories, approved, isDraft, url, onDone }: LineProps) {
  const [description, setDescription] = useState(line.description)
  const [category, setCategory] = useState<LineCategory>(line.category)
  const [planned, setPlanned] = useState(String(line.planned))
  const [actual, setActual] = useState(line.actual == null ? '' : String(line.actual))
  const action = useAction()

  useEffect(() => {
    setActual(line.actual == null ? '' : String(line.actual))
  }, [line.actual])

  const save = async (e: FormEvent) => {
    e.preventDefault()
    // An approved plan accepts a line only with its budget unchanged, so those fields are sent as they were.
    const body = {
      kind: line.kind,
      category: approved ? line.category : category,
      description: description.trim(),
      planned: approved ? line.planned : (numberOrNull(planned) ?? 0),
      actual: numberOrNull(actual),
      sortOrder: line.sortOrder,
    }
    if (await action.run(() => put(url, body))) onDone()
  }
  const remove = async () => {
    if (await action.run(() => del(url).then(() => true))) onDone()
  }

  return (
    <form className="setting-row plan-line" onSubmit={save}>
      <fieldset disabled={action.busy}>
        <label className="wide">
          {el.plan.description}
          <input required value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>
        <label>
          {el.plan.category}
          <select value={category} disabled={approved} onChange={(e) => setCategory(e.target.value as LineCategory)}>
            {categories.map((c) => (
              <option key={c} value={c}>
                {el.lineCategory[c]}
              </option>
            ))}
          </select>
        </label>
        <label>
          {el.plan.planned} (€)
          <input required inputMode="decimal" disabled={approved} value={planned} onChange={(e) => setPlanned(e.target.value)} />
        </label>
        <label>
          {el.plan.actual} (€)
          <input inputMode="decimal" value={actual} onChange={(e) => setActual(e.target.value)} />
        </label>
        <div className="actions">
          <button className="primary" type="submit">
            {el.common.save}
          </button>
          {!approved && !isDraft && (
            <button type="button" className="quiet danger" onClick={remove}>
              {el.common.remove}
            </button>
          )}
        </div>
      </fieldset>
      {action.error && <p className="notice error">{action.error}</p>}
    </form>
  )
}

function Notes({ plan, url, onSaved }: { plan: Plan; url: string; onSaved: (p: Plan) => void }) {
  const [notes, setNotes] = useState(plan.notes ?? '')
  const action = useAction()
  const save = async (e: FormEvent) => {
    e.preventDefault()
    const updated = await action.run(() => put<Plan>(url, { notes: orNull(notes) }))
    if (updated) onSaved(updated)
  }
  return (
    <form className="form" onSubmit={save}>
      <label>
        {el.plan.notes}
        <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </label>
      {action.error && <p className="notice error">{action.error}</p>}
      <div className="actions">
        <button type="submit" disabled={action.busy || notes === (plan.notes ?? '')}>
          {el.plan.saveNotes}
        </button>
      </div>
    </form>
  )
}
