import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useCentre } from '../App'
import { newId } from '../api'
import { el } from '../el'
import type { Item, Unit, UnitState } from '../types'
import { deleteUnit, saveCategory, saveItem, saveUnit, useInventory } from './data'
import PhotoSlot from './PhotoSlot'

const NEW_CATEGORY = '__new__'

export default function ItemPage() {
  const { id } = useParams()
  const isNew = id === 'new'
  const { base } = useCentre()
  const navigate = useNavigate()
  // Where to go after saving: back to a running count if the item was added from there.
  const [params] = useSearchParams()
  const back = params.get('back')?.startsWith('/inventory/counts/') ? params.get('back')! : '/inventory'
  const { categories, items, units, loading } = useInventory(base)
  const [form, setForm] = useState<Item | null>(null)
  const [categoryChoice, setCategoryChoice] = useState('')
  const [categoryName, setCategoryName] = useState('')

  // Fill the form once, when the lists arrive.
  useEffect(() => {
    if (form || !items || !categories) return
    const existing = items.find((i) => i.id === id)
    if (existing) {
      setForm(existing)
      setCategoryChoice(existing.categoryId)
    } else if (isNew) {
      setForm({
        id: newId(),
        categoryId: '',
        name: '',
        unit: el.importer.defaultUnit,
        location: null,
        notes: null,
        lendable: false,
        archived: false,
        lastQuantity: null,
        lastCountLabel: null,
      })
      setCategoryChoice(categories[0]?.id ?? NEW_CATEGORY)
    }
  }, [form, items, categories, id, isNew])

  if (!items || !categories) return <p className="notice">{loading ? el.common.loading : el.common.nothingSaved}</p>
  if (!form) return <p className="notice">{el.item.notFound}</p>

  const set = (patch: Partial<Item>) => setForm({ ...form, ...patch })

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    let categoryId = categoryChoice
    if (categoryChoice === NEW_CATEGORY) {
      categoryId = newId()
      const sortOrder = Math.max(0, ...categories.map((c) => c.sortOrder)) + 1
      await saveCategory(base, { id: categoryId, name: categoryName.trim(), sortOrder })
    }
    await saveItem(base, { ...form, categoryId, name: form.name.trim(), unit: form.unit.trim() })
    navigate(back)
  }

  const saved = items.some((i) => i.id === form.id)

  return (
    <>
      <p className="crumb">
        <Link to={back}>{back === '/inventory' ? el.inventory.title : el.counts.title}</Link>
      </p>
      <h1>{isNew ? el.item.newTitle : form.name}</h1>
      <PhotoSlot large />
      <form className="form" onSubmit={submit}>
        <label>
          {el.item.name}
          <input required value={form.name} onChange={(e) => set({ name: e.target.value })} />
        </label>
        <label>
          {el.item.category}
          <select value={categoryChoice} onChange={(e) => setCategoryChoice(e.target.value)}>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
            <option value={NEW_CATEGORY}>{el.item.newCategory}</option>
          </select>
        </label>
        {categoryChoice === NEW_CATEGORY && (
          <label>
            {el.item.categoryName}
            <input required value={categoryName} onChange={(e) => setCategoryName(e.target.value)} />
          </label>
        )}
        <div className="row">
          <label>
            {el.item.unit}
            <input required value={form.unit} onChange={(e) => set({ unit: e.target.value })} />
          </label>
          <label>
            {el.item.location}
            <input
              value={form.location ?? ''}
              placeholder={el.item.locationPlaceholder}
              onChange={(e) => set({ location: e.target.value || null })}
            />
          </label>
        </div>
        <label>
          {el.common.notes}
          <textarea rows={2} value={form.notes ?? ''} onChange={(e) => set({ notes: e.target.value || null })} />
        </label>
        <label className="check">
          <input type="checkbox" checked={form.lendable} onChange={(e) => set({ lendable: e.target.checked })} />
          {el.item.lendable}
        </label>
        {!isNew && (
          <label className="check">
            <input type="checkbox" checked={form.archived} onChange={(e) => set({ archived: e.target.checked })} />
            {el.item.archived}
          </label>
        )}
        <div className="actions">
          <button className="primary" type="submit">
            {el.common.save}
          </button>
          <Link className="button" to={back}>
            {el.common.cancel}
          </Link>
        </div>
      </form>

      <section className="units">
        <h2>{el.item.units}</h2>
        <p className="help">{el.item.unitsHelp}</p>
        {saved ? (
          <Units base={base} itemId={form.id} units={(units ?? []).filter((u) => u.itemId === form.id)} />
        ) : (
          <p className="notice">{el.item.saveFirst}</p>
        )}
      </section>
    </>
  )
}

function Units({ base, itemId, units }: { base: string; itemId: string; units: Unit[] }) {
  const add = () =>
    saveUnit(base, {
      id: newId(),
      itemId,
      label: String(units.length + 1),
      state: 'OK',
      serviceDue: null,
      expiresOn: null,
      notes: null,
    })

  return (
    <>
      {units.map((unit) => (
        <UnitRow key={unit.id} base={base} unit={unit} />
      ))}
      <button onClick={add}>{el.item.addUnit}</button>
    </>
  )
}

function UnitRow({ base, unit }: { base: string; unit: Unit }) {
  const [label, setLabel] = useState(unit.label)
  const save = (patch: Partial<Unit>) => saveUnit(base, { ...unit, label: label.trim() || unit.label, ...patch })

  return (
    <fieldset className="unit">
      <label>
        {el.item.unitLabel}
        <input value={label} onChange={(e) => setLabel(e.target.value)} onBlur={() => label !== unit.label && save({})} />
      </label>
      <label>
        {el.item.unitState}
        <select value={unit.state} onChange={(e) => save({ state: e.target.value as UnitState })}>
          {(Object.keys(el.unitState) as UnitState[]).map((s) => (
            <option key={s} value={s}>
              {el.unitState[s]}
            </option>
          ))}
        </select>
      </label>
      <label>
        {el.item.serviceDue}
        <input type="date" value={unit.serviceDue ?? ''} onChange={(e) => save({ serviceDue: e.target.value || null })} />
      </label>
      <label>
        {el.item.expiresOn}
        <input type="date" value={unit.expiresOn ?? ''} onChange={(e) => save({ expiresOn: e.target.value || null })} />
      </label>
      <button className="quiet danger" onClick={() => deleteUnit(base, unit)}>
        {el.common.remove}
      </button>
    </fieldset>
  )
}
