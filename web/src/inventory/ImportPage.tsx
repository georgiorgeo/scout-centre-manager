import { readSheet } from 'read-excel-file/browser'
import { useState, type ChangeEvent } from 'react'
import { Link } from 'react-router-dom'
import { useCentre } from '../App'
import { newId } from '../api'
import { el } from '../el'
import type { Count, Item } from '../types'
import { recordLine, saveCategory, saveCount, saveItem, useInventory } from './data'
import { parseInventorySheet, type Cell, type ParsedSheet } from './parseSheet'

export default function ImportPage() {
  const { base } = useCentre()
  const { categories } = useInventory(base)
  const [sheet, setSheet] = useState<ParsedSheet | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [finished, setFinished] = useState(false)

  const choose = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setFinished(false)
    try {
      const parsed = parseInventorySheet((await readSheet(file)) as Cell[][])
      setSheet(parsed)
      setProblem(parsed ? null : el.importer.noHeader)
    } catch (err) {
      setSheet(null)
      setProblem((err as Error).message)
    }
  }

  const run = async () => {
    if (!sheet) return
    setProgress({ done: 0, total: sheet.items.length })

    // Reuse categories that already exist under the same name.
    const categoryIds = new Map((categories ?? []).map((c) => [c.name, c.id]))
    let sortOrder = Math.max(0, ...(categories ?? []).map((c) => c.sortOrder))
    for (const name of sheet.categories) {
      if (categoryIds.has(name)) continue
      const id = newId()
      categoryIds.set(name, id)
      await saveCategory(base, { id, name, sortOrder: ++sortOrder })
    }

    const counts: Count[] = []
    for (const c of sheet.counts) {
      const count: Count = { id: newId(), label: c.label, startedOn: `${c.label}-01-01`, closedAt: null, lines: [] }
      counts.push(count)
      await saveCount(base, count)
    }

    let done = 0
    for (const row of sheet.items) {
      const item: Item = {
        id: newId(),
        categoryId: categoryIds.get(row.category)!,
        name: row.name,
        unit: el.importer.defaultUnit,
        location: null,
        // A comment without a number cannot be a count, so it stays on the item itself.
        notes:
          sheet.counts
            .filter((c) => row.quantities[c.index] == null && row.notes[c.index])
            .map((c) => `${c.label}: ${row.notes[c.index]}`)
            .join('. ') || null,
        lendable: false,
        archived: false,
        lastQuantity: null,
        lastCountLabel: null,
      }
      await saveItem(base, item)
      for (const c of sheet.counts) {
        const quantity = row.quantities[c.index]
        if (quantity != null) await recordLine(base, counts[c.index], item, null, quantity, row.notes[c.index])
      }
      setProgress({ done: ++done, total: sheet.items.length })
    }
    setProgress(null)
    setSheet(null)
    setFinished(true)
  }

  return (
    <>
      <p className="crumb">
        <Link to="/inventory">{el.inventory.title}</Link>
      </p>
      <h1>{el.importer.title}</h1>
      <p className="help">{el.importer.explain}</p>
      <label className="button file">
        {el.importer.choose}
        <input type="file" accept=".xlsx" onChange={choose} disabled={progress != null} />
      </label>
      {problem && <p className="notice error">{problem}</p>}
      {sheet && !progress && (
        <div className="empty">
          <p>
            {el.importer.preview(
              sheet.categories.length,
              sheet.items.length,
              sheet.counts.map((c) => c.label).join(', '),
            )}
          </p>
          <button className="primary" onClick={run}>
            {el.importer.run}
          </button>
        </div>
      )}
      {progress && (
        <div className="progress">
          <progress value={progress.done} max={progress.total} />
          <span>{el.importer.running(progress.done, progress.total)}</span>
        </div>
      )}
      {finished && (
        <p className="notice ok">
          {el.importer.done} <Link to="/inventory">{el.inventory.title}</Link>
        </p>
      )}
    </>
  )
}
