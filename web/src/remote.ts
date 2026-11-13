// Screens that work only with signal: bookings, settings and the yearly plan.
// Nothing here is kept on the device, because bookings hold minors' personal data.

import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError, OfflineError, get } from './api'
import { el } from './el'

/** A Greek sentence for a failed request. The server answers in English for developers. */
export function explain(e: unknown): string {
  if (e instanceof OfflineError) return el.errors.offline
  if (!(e instanceof ApiError)) return el.errors.unexpected
  const m = e.message ?? ''
  if (m.startsWith('Space already booked by:')) return el.errors.spaceTaken(m.slice(m.indexOf(':') + 1).trim())
  if (m.includes('can no longer change') || m.startsWith('Booking is already')) return el.errors.bookingLocked
  if (m.startsWith('Only a waiting application')) return el.errors.notWaiting
  if (m.startsWith('Only an approved booking')) return el.errors.notApproved
  if (m.startsWith('Departure is before arrival')) return el.errors.datesReversed
  if (m.startsWith('Plan is approved')) return el.errors.planApproved
  if (m.startsWith('A leader cannot')) return el.errors.ownAccess
  if (e.status === 401) return el.errors.signedOut
  if (e.status === 403) return el.common.leaderOnly
  if (e.status === 404) return el.errors.notFound
  if (e.status === 400) return el.errors.badInput
  return el.errors.unexpected
}

function signedOutCheck(e: unknown) {
  // The session ended: reloading shows the sign-in screen.
  if (e instanceof ApiError && e.status === 401) location.reload()
}

/** Reads from the server on every visit. `missing` is true when the server answered 404. */
export function useRemote<T>(url: string | null) {
  const [data, setData] = useState<T>()
  const [error, setError] = useState<string | null>(null)
  const [missing, setMissing] = useState(false)
  const [loading, setLoading] = useState(true)
  const [tick, setTick] = useState(0)
  const reload = useCallback(() => setTick((t) => t + 1), [])
  const shown = useRef(url)

  useEffect(() => {
    if (!url) return
    // Another year or booking: drop what belonged to the previous one. A reload keeps it.
    if (shown.current !== url) {
      shown.current = url
      setData(undefined)
      setMissing(false)
    }
    let current = true
    setLoading(true)
    get<T>(url)
      .then((d) => {
        if (!current) return
        setData(d)
        setError(null)
        setMissing(false)
      })
      .catch((e) => {
        if (!current) return
        signedOutCheck(e)
        if (e instanceof ApiError && e.status === 404) {
          setData(undefined)
          setMissing(true)
          setError(null)
        } else setError(explain(e))
      })
      .finally(() => current && setLoading(false))
    return () => {
      current = false
    }
  }, [url, tick])

  return { data, setData, error, missing, loading, reload }
}

/**
 * Runs one change at a time and keeps its failure as a Greek message.
 * `run` gives back the action's result, or undefined when it failed; actions that
 * have no result should give back true.
 */
export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const run = useCallback(async <R>(action: () => Promise<R>): Promise<R | undefined> => {
    setBusy(true)
    setError(null)
    try {
      return await action()
    } catch (e) {
      // A save that hits an ended session keeps the form; explain() says to sign in again.
      setError(explain(e))
      return undefined
    } finally {
      setBusy(false)
    }
  }, [])
  return { busy, error, setError, run }
}

/** An empty form field becomes null, which is what the server expects. */
export const orNull = (s: string | null | undefined) => (s == null || s.trim() === '' ? null : s.trim())
export const numberOrNull = (s: string) => (s.trim() === '' ? null : Number(s.replace(',', '.')))
/** A stored amount as a Greek form field shows it: 2.5 becomes "2,5". */
export const decimalText = (n: number | null | undefined) => (n == null ? '' : String(n).replace('.', ','))
