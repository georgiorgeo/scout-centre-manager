// Reads an inventory spreadsheet laid out the way centres keep them:
//
//   Είδος                | 2024 | Σχόλια | 2026 | (σχόλια)
//   Υλικά Μαγειρείου                                  <- nothing but a name: a category
//   Κατσαρόλες Μεγάλες   | 5    | ...    | 4    |
//
// A column whose title is a year holds that year's count. The column to its right,
// when its title is not a year, holds the comments of that count.

export type Cell = string | number | boolean | Date | null | undefined

export interface ParsedCount {
  label: string
  /** Position in each item's quantities and notes. */
  index: number
}

export interface ParsedItem {
  category: string
  name: string
  quantities: (number | null)[]
  notes: (string | null)[]
}

export interface ParsedSheet {
  counts: ParsedCount[]
  categories: string[]
  items: ParsedItem[]
}

const text = (cell: Cell) => (cell == null ? '' : String(cell).trim())
const isYear = (cell: Cell) => /^(19|20)\d\d$/.test(text(cell))

/** A count cell: a number, or text such as "2 κουτιά", whose leading number is the quantity. */
function toQuantity(cell: Cell): { quantity: number | null; remark: string | null } {
  if (typeof cell === 'number') return { quantity: cell >= 0 ? cell : null, remark: null }
  const t = text(cell)
  const lead = t.match(/^\d+(?:[.,]\d+)?/)
  const quantity = lead ? Number(lead[0].replace(',', '.')) : null
  return { quantity, remark: t && (!lead || lead[0] !== t) ? t : null }
}

/** Returns null when no header row with an «Είδος» column exists. */
export function parseInventorySheet(rows: Cell[][]): ParsedSheet | null {
  const headerAt = rows.findIndex((r) => r.some((c) => text(c).toLocaleLowerCase('el').startsWith('είδος')))
  if (headerAt < 0) return null
  const header = rows[headerAt]
  const nameCol = header.findIndex((c) => text(c).toLocaleLowerCase('el').startsWith('είδος'))

  const columns: { label: string; quantityCol: number; noteCol: number | null }[] = []
  header.forEach((cell, col) => {
    if (!isYear(cell)) return
    const next = col + 1
    const hasNoteCol = next !== nameCol && !isYear(header[next]) && rows.some((r, i) => i > headerAt && text(r[next]))
    columns.push({ label: text(cell), quantityCol: col, noteCol: hasNoteCol ? next : null })
  })

  const categories: string[] = []
  const items: ParsedItem[] = []
  let category = ''
  for (const row of rows.slice(headerAt + 1)) {
    const name = text(row[nameCol]).replace(/\s+/g, ' ')
    if (!name) continue
    // A category row has nothing but its name.
    if (row.every((cell, col) => col === nameCol || !text(cell))) {
      category = name
      if (!categories.includes(name)) categories.push(name)
      continue
    }
    const cells = columns.map((c) => toQuantity(row[c.quantityCol]))
    const quantities = cells.map((c) => c.quantity)
    const notes = columns.map((c, i) => {
      const parts = [cells[i].remark, c.noteCol == null ? '' : text(row[c.noteCol])].filter(Boolean)
      return parts.length ? parts.join('. ') : null
    })
    if (!category) {
      category = 'Γενικά'
      categories.push(category)
    }
    items.push({ category, name, quantities, notes })
  }
  return { counts: columns.map((c, index) => ({ label: c.label, index })), categories, items }
}
