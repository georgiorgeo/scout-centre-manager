import { useEffect } from 'react'
import { el } from './el'

const LENGTH_MS = 2600
const REDUCED_MS = 900

/**
 * Plays once right after signing in: a ridge draws itself, firs rise along it,
 * the centre's name appears, then the cover lifts off the app. A tap skips it.
 */
export default function Intro({ centreName, onDone }: { centreName: string; onDone: () => void }) {
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const timer = window.setTimeout(onDone, reduced ? REDUCED_MS : LENGTH_MS)
    return () => window.clearTimeout(timer)
  }, [onDone])

  return (
    <div className="intro" role="presentation" onClick={onDone}>
      <svg className="intro-mark" viewBox="0 0 320 150" aria-hidden="true">
        <path className="intro-ridge" pathLength={1} d="M8 128 L70 74 L104 100 L158 34 L204 92 L236 64 L312 128" />
        <g className="intro-firs">
          <path style={{ animationDelay: '0.75s' }} d="M58 128 l10 -26 l10 26 z M68 128 v6" />
          <path style={{ animationDelay: '0.9s' }} d="M84 128 l13 -34 l13 34 z M97 128 v6" />
          <path style={{ animationDelay: '1.05s' }} d="M214 128 l12 -30 l12 30 z M226 128 v6" />
          <path style={{ animationDelay: '1.2s' }} d="M240 128 l9 -22 l9 22 z M249 128 v6" />
        </g>
        <path className="intro-ground" pathLength={1} d="M8 134 H312" />
      </svg>
      <p className="intro-centre">{centreName}</p>
      <p className="intro-greeting">{el.intro.greeting}</p>
    </div>
  )
}
