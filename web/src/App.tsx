import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { ApiError, get, post } from './api'
import { el } from './el'
import Intro from './Intro'
import CountPage from './inventory/CountPage'
import CountsPage from './inventory/CountsPage'
import ImportPage from './inventory/ImportPage'
import InventoryPage from './inventory/InventoryPage'
import ItemPage from './inventory/ItemPage'
import { dismissRejected, useSyncStatus } from './offline'
import BookingFormPage from './bookings/BookingFormPage'
import BookingPage from './bookings/BookingPage'
import BookingsPage from './bookings/BookingsPage'
import { ApprovalPrint, StatisticsSheetPrint } from './bookings/PrintPages'
import RosterPage from './bookings/RosterPage'
import StatisticsPage from './bookings/StatisticsPage'
import PlanPage from './plan/PlanPage'
import SettingsPage from './settings/SettingsPage'
import type { Me, Membership } from './types'

const ME_KEY = 'me'

interface Centre {
  me: Me
  centre: Membership
  /** Address prefix of everything that belongs to this centre. */
  base: string
  isLeader: boolean
  /** Shows a changed membership (such as new contact details) without reloading the app. */
  updateCentre: (m: Membership) => void
}

const CentreContext = createContext<Centre | null>(null)

export function useCentre(): Centre {
  const value = useContext(CentreContext)
  if (!value) throw new Error('No centre')
  return value
}

type Session = { state: 'loading' } | { state: 'signedOut' } | { state: 'unreachable' } | { state: 'ready'; me: Me }

export default function App() {
  const [session, setSession] = useState<Session>({ state: 'loading' })
  const [intro, setIntro] = useState(false)
  const endIntro = useCallback(() => setIntro(false), [])

  const check = () => {
    setSession({ state: 'loading' })
    get<Me>('/api/me')
      .then((me) => {
        // Nobody was signed in on this device before, so this is a fresh sign-in: play the intro.
        if (!localStorage.getItem(ME_KEY)) setIntro(true)
        localStorage.setItem(ME_KEY, JSON.stringify(me))
        setSession({ state: 'ready', me })
      })
      .catch((e) => {
        if (e instanceof ApiError) {
          localStorage.removeItem(ME_KEY)
          setSession({ state: 'signedOut' })
          return
        }
        // No signal: carry on as the person who last signed in on this device.
        const saved = localStorage.getItem(ME_KEY)
        setSession(saved ? { state: 'ready', me: JSON.parse(saved) } : { state: 'unreachable' })
      })
  }
  useEffect(check, [])

  if (session.state === 'loading') return <p className="notice">{el.common.loading}</p>
  if (session.state === 'unreachable') {
    return (
      <main className="gate">
        <h1>{el.appName}</h1>
        <p>{el.login.offline}</p>
        <button className="primary" onClick={check}>
          {el.login.retry}
        </button>
      </main>
    )
  }
  if (session.state === 'signedOut') {
    // The server sends refused Google accounts back here with ?signin=denied.
    const denied = new URLSearchParams(location.search).get('signin') === 'denied'
    return (
      <main className="gate">
        <h1>{el.appName}</h1>
        {denied && (
          <p className="notice error" role="alert">
            {el.login.denied}
          </p>
        )}
        <p>{el.login.explain}</p>
        <a className="button primary" href="/login">
          {el.login.button}
        </a>
      </main>
    )
  }
  const centre = session.me.memberships[0]
  if (!centre) {
    return (
      <main className="gate">
        <h1>{el.appName}</h1>
        <p>{el.login.noCentre}</p>
      </main>
    )
  }
  const value: Centre = {
    me: session.me,
    centre,
    base: `/api/centres/${centre.centreId}`,
    isLeader: centre.role === 'LEADER',
    updateCentre: (m) => {
      const me = { ...session.me, memberships: session.me.memberships.map((x) => (x.centreId === m.centreId ? m : x)) }
      localStorage.setItem(ME_KEY, JSON.stringify(me))
      setSession({ state: 'ready', me })
    },
  }
  return (
    <CentreContext.Provider value={value}>
      <Shell />
      {intro && <Intro centreName={centre.centreName} onDone={endIntro} />}
    </CentreContext.Provider>
  )
}

function Shell() {
  const { centre, me } = useCentre()
  const sync = useSyncStatus()

  const logout = async () => {
    localStorage.removeItem(ME_KEY)
    await post('/logout').catch(() => undefined)
    location.assign('/')
  }

  return (
    <div className="shell">
      <header className="top">
        <div className="top-title">
          <strong>{centre.centreName}</strong>
          <span>{me.displayName}</span>
        </div>
        {(!sync.online || sync.waiting > 0) && (
          <div className="sync" role="status">
            {!sync.online && <span className="sync-offline">{el.sync.offline}</span>}
            {sync.waiting > 0 && <span>{el.sync.waiting(sync.waiting)}</span>}
          </div>
        )}
        <button className="quiet" onClick={logout}>
          {el.login.logout}
        </button>
      </header>

      {sync.rejected.length > 0 && (
        <div className="rejected" role="alert">
          <strong>{el.sync.rejectedTitle}</strong>
          <ul>
            {sync.rejected.map((r, i) => (
              <li key={i}>{r.message}</li>
            ))}
          </ul>
          <button onClick={dismissRejected}>{el.sync.dismiss}</button>
        </div>
      )}

      <main className="page">
        <Routes>
          <Route path="/" element={<Navigate to="/inventory" replace />} />
          <Route path="/inventory" element={<InventoryPage />} />
          <Route path="/inventory/items/:id" element={<ItemPage />} />
          <Route path="/inventory/counts" element={<CountsPage />} />
          <Route path="/inventory/counts/:id" element={<CountPage />} />
          <Route path="/inventory/import" element={<ImportPage />} />
          <Route path="/bookings" element={<BookingsPage />} />
          <Route path="/bookings/new" element={<BookingFormPage />} />
          <Route path="/bookings/statistics" element={<StatisticsPage />} />
          <Route path="/bookings/:id" element={<BookingPage />} />
          <Route path="/bookings/:id/edit" element={<BookingFormPage />} />
          <Route path="/bookings/:id/roster" element={<RosterPage />} />
          <Route path="/bookings/:id/print/approval" element={<ApprovalPrint />} />
          <Route path="/bookings/:id/print/statistics" element={<StatisticsSheetPrint />} />
          <Route path="/plan" element={<PlanPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/inventory" replace />} />
        </Routes>
      </main>

      <nav className="tabs" aria-label={el.appName}>
        <NavLink to="/inventory">{el.nav.inventory}</NavLink>
        <NavLink to="/bookings">{el.nav.bookings}</NavLink>
        <NavLink to="/plan">{el.nav.plan}</NavLink>
        <NavLink to="/settings">{el.nav.settings}</NavLink>
      </nav>
    </div>
  )
}
