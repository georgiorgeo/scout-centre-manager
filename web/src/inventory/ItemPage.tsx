import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useCentre } from '../App'
import { newId } from '../api'
import { el } from '../el'
import type { Item, Unit, UnitState } from '../types'
import { deleteUnit, pieceName, piecesOf, placeholderCount, saveCategory, saveItem, saveUnit, useInventory } from './data'
import { addPhoto } from './photos'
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
          <Pieces base={base} item={items.find((i) => i.id === form.id)!} pieces={piecesOf(units, form.id)} />
        ) : (
          <p className="notice">{el.item.saveFirst}</p>
        )}
      </section>
    </>
  )
}

/** Photographs a piece, saying so if the picture could not be read. */
async function withPhoto(base: string, file: File, save: (photoId: string) => Promise<void>) {
  let photoId: string
  try {
    photoId = await addPhoto(base, file)
  } catch {
    window.alert(el.photo.failed)
    return
  }
  await save(photoId)
}

function Pieces({ base, item, pieces }: { base: string; item: Item; pieces: Unit[] }) {
  const empty = placeholderCount(item, pieces)
  const nextPosition = Math.max(-1, ...pieces.map((p) => p.position)) + 1
  const newPiece = (photoId: string | null): Unit => ({
    id: newId(),
    itemId: item.id,
    label: null,
    state: 'OK',
    serviceDue: null,
    expiresOn: null,
    notes: null,
    copies: 1,
    position: nextPosition,
    photoId,
  })
  const addWithPhoto = (file: File) => withPhoto(base, file, (photoId) => saveUnit(base, newPiece(photoId)))
  // Show a handful of empty slots; the number says how many there are in all.
  const shown = Math.min(empty, 6)

  return (
    <>
      {pieces.map((piece) => (
        <PieceRow key={piece.id} base={base} piece={piece} name={pieceName(piece, pieces)} rest={empty} />
      ))}
      {empty > 0 && (
        <div className="placeholders">
          <p>
            <b>{el.item.placeholders(empty)}</b>
          </p>
          <p className="help">{el.item.placeholdersHelp}</p>
          <div className="placeholder-slots">
            {Array.from({ length: shown }, (_, k) => (
              <PhotoSlot key={k} base={base} photoId={null} onPick={addWithPhoto} />
            ))}
            {empty > shown && <span className="placeholder-more">{el.item.moreSlots(empty - shown)}</span>}
          </div>
        </div>
      )}
      <button onClick={() => saveUnit(base, newPiece(null))}>{el.item.addUnit}</button>
    </>
  )
}

function PieceRow({ base, piece, name, rest }: { base: string; piece: Unit; name: string; rest: number }) {
  const [label, setLabel] = useState(piece.label ?? '')
  const tracked = piece.state !== 'OK' || piece.serviceDue != null || piece.expiresOn != null
  const [details, setDetails] = useState(tracked)
  const save = (patch: Partial<Unit>) => saveUnit(base, { ...piece, label: label.trim() || null, ...patch })
  const pick = (file: File) => withPhoto(base, file, (photoId) => save({ photoId }))

  return (
    <fieldset className="piece">
      <PhotoSlot base={base} photoId={piece.photoId} name={name} onPick={pick} />
      <div className="piece-body">
        <label>
          {el.item.unitLabel}
          <input
            value={label}
            placeholder={el.item.unitLabelPlaceholder}
            onChange={(e) => setLabel(e.target.value)}
            onBlur={() => (label.trim() || null) !== piece.label && save({})}
          />
        </label>
        <div className="piece-copies">
          <span>{el.item.copies}</span>
          <div className="stepper">
            <button
              type="button"
              disabled={piece.copies <= 1}
              onClick={() => save({ copies: piece.copies - 1 })}
              aria-label={el.item.fewerCopies}
            >
              −
            </button>
            <output>×{piece.copies}</output>
            <button type="button" onClick={() => save({ copies: piece.copies + 1 })} aria-label={el.item.moreCopies}>
              +
            </button>
          </div>
          {rest > 0 && (
            <button type="button" className="quiet" onClick={() => save({ copies: piece.copies + rest })}>
              {el.item.restSame(rest)}
            </button>
          )}
        </div>
        {details ? (
          <div className="piece-details">
            <label>
              {el.item.unitState}
              <select value={piece.state} onChange={(e) => save({ state: e.target.value as UnitState })}>
                {(Object.keys(el.unitState) as UnitState[]).map((s) => (
                  <option key={s} value={s}>
                    {el.unitState[s]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {el.item.serviceDue}
              <input
                type="date"
                value={piece.serviceDue ?? ''}
                onChange={(e) => save({ serviceDue: e.target.value || null })}
              />
            </label>
            <label>
              {el.item.expiresOn}
              <input
                type="date"
                value={piece.expiresOn ?? ''}
                onChange={(e) => save({ expiresOn: e.target.value || null })}
              />
            </label>
          </div>
        ) : (
          <button type="button" className="quiet" onClick={() => setDetails(true)}>
            {el.item.details}
          </button>
        )}
        <button type="button" className="quiet danger" onClick={() => deleteUnit(base, piece)}>
          {el.common.remove}
        </button>
      </div>
    </fieldset>
  )
}
