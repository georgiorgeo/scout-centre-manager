// Offline support for the inventory.
//
// Lists read from the server are saved on the device. A change is applied to the
// saved lists at once and put in a queue; the queue is sent to the server in order
// whenever there is signal. Every change carries an id made on the device, so
// sending the same change twice does no harm.
//
// While changes are waiting, lists are served from the device, so a reload never
// hides work that has not been uploaded yet.

import { openDB, type IDBPDatabase } from 'idb'
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { ApiError, OfflineError, request } from './api'

interface Queued {
  key?: number
  method: string
  url: string
  body?: unknown
}

export interface Rejected {
  url: string
  message: string
}

let dbPromise: Promise<IDBPDatabase> | undefined

function db() {
  dbPromise ??= openDB('scout-centre', 2, {
    upgrade(d, oldVersion) {
      if (oldVersion < 1) {
        d.createObjectStore('lists')
        d.createObjectStore('queue', { keyPath: 'key', autoIncrement: true })
      }
      // Photo thumbnails by photo id, so pieces can be recognised without signal.
      if (oldVersion < 2) d.createObjectStore('thumbnails')
    },
  })
  return dbPromise
}

// ---- status shown in the header ----

export interface SyncStatus {
  waiting: number
  online: boolean
  rejected: Rejected[]
}

let status: SyncStatus = { waiting: 0, online: true, rejected: [] }
const listeners = new Set<() => void>()

function setStatus(patch: Partial<SyncStatus>) {
  status = { ...status, ...patch }
  listeners.forEach((l) => l())
}

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => status,
  )
}

export function dismissRejected() {
  setStatus({ rejected: [] })
}

// ---- lists ----

const changed = new EventTarget()

/** The list at this address: fresh from the server when possible, else the saved copy. */
export async function load<T>(url: string): Promise<T | undefined> {
  const d = await db()
  await sync()
  if ((await d.count('queue')) === 0) {
    try {
      const fresh = await request<T>('GET', url)
      await d.put('lists', fresh, url)
      setStatus({ online: true })
      return fresh
    } catch (e) {
      if (!(e instanceof OfflineError)) throw e
      setStatus({ online: false })
    }
  }
  return (await d.get('lists', url)) as T | undefined
}

/**
 * Makes a change: updates the saved lists now and queues the request for the server.
 * Each edit names a saved list and how the change alters it.
 */
export async function change(
  method: 'PUT' | 'POST' | 'DELETE',
  url: string,
  body: unknown,
  edits: { list: string; apply: (old: any) => any }[],
): Promise<void> {
  const d = await db()
  const tx = d.transaction(['lists', 'queue'], 'readwrite')
  for (const edit of edits) {
    const old = await tx.objectStore('lists').get(edit.list)
    await tx.objectStore('lists').put(edit.apply(old), edit.list)
  }
  await tx.objectStore('queue').add({ method, url, body } satisfies Queued)
  await tx.done
  setStatus({ waiting: status.waiting + 1 })
  edits.forEach((e) => changed.dispatchEvent(new CustomEvent(e.list)))
  void sync()
}

let running: Promise<void> | undefined

/** Sends waiting changes in order. Stops at the first one that cannot reach the server. */
export function sync(): Promise<void> {
  running ??= send().finally(() => {
    running = undefined
  })
  return running
}

async function send() {
  const d = await db()
  for (;;) {
    const next = (await d.getAll('queue', undefined, 1))[0] as Queued | undefined
    if (!next) break
    try {
      await request(next.method, next.url, next.body)
      setStatus({ online: true })
    } catch (e) {
      if (e instanceof ApiError && e.status !== 401 && e.status < 500) {
        // The server understood and refused, for example a count that was closed
        // meanwhile. Retrying cannot help, so report it and move on.
        setStatus({ rejected: [...status.rejected, { url: next.url, message: e.message }] })
      } else {
        if (e instanceof OfflineError) setStatus({ online: false })
        break
      }
    }
    await d.delete('queue', next.key!)
  }
  setStatus({ waiting: await d.count('queue') })
}

// ---- photo thumbnails ----

export async function saveThumbnail(id: string, thumbnail: Blob) {
  await (await db()).put('thumbnails', thumbnail, id)
}

/** The thumbnail from the device, else from the server (and then kept on the device). */
export async function thumbnail(id: string, url: string): Promise<Blob | undefined> {
  const d = await db()
  const saved = (await d.get('thumbnails', id)) as Blob | undefined
  if (saved) return saved
  try {
    const res = await fetch(url, { credentials: 'same-origin' })
    if (!res.ok) return undefined
    const blob = await res.blob()
    await d.put('thumbnails', blob, id)
    return blob
  } catch {
    return undefined
  }
}

// ---- React ----

/** A saved-and-synced list. Re-reads itself when a change touches it. */
export function useList<T>(url: string | null): {
  data: T | undefined
  /** True until the first answer, from the server or the device, has arrived. */
  loading: boolean
  error: string | null
  reload: () => void
} {
  const [data, setData] = useState<T>()
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [tick, setTick] = useState(0)
  const reload = useCallback(() => setTick((t) => t + 1), [])

  useEffect(() => {
    if (!url) return
    let current = true
    load<T>(url)
      .then((d) => current && (setData(d), setError(null)))
      .catch((e) => current && setError(e.message))
      .finally(() => current && setLoading(false))
    const onChange = async () => {
      const saved = (await (await db()).get('lists', url)) as T | undefined
      if (current) setData(saved)
    }
    changed.addEventListener(url, onChange)
    return () => {
      current = false
      changed.removeEventListener(url, onChange)
    }
  }, [url, tick])

  return { data, loading, error, reload }
}

/** Replaces the entry with the same id, or adds it. */
export function upsert<T extends { id: string }>(entry: T) {
  return (old: T[] | undefined) => {
    const list = old ?? []
    return list.some((x) => x.id === entry.id) ? list.map((x) => (x.id === entry.id ? entry : x)) : [...list, entry]
  }
}

export function remove<T extends { id: string }>(id: string) {
  return (old: T[] | undefined) => (old ?? []).filter((x) => x.id !== id)
}

window.addEventListener('online', () => void sync())
void db().then(async (d) => setStatus({ waiting: await d.count('queue') }))
