import { useEffect, useState } from 'react'

export default function Skeleton({ variant = 'replay' }) {
  const [slow, setSlow] = useState(false)

  useEffect(() => {
    const id = setTimeout(() => setSlow(true), 3500)
    return () => clearTimeout(id)
  }, [])

  return (
    <div className={`skeleton-wrap skeleton-${variant}`} role="status" aria-live="polite">
      {variant === 'replay' ? (
        <div className="skeleton-replay-grid">
          <div className="sk-block sk-col" />
          <div className="sk-block sk-center" />
          <div className="sk-block sk-col" />
        </div>
      ) : (
        <div className="skeleton-cards">
          <div className="sk-block sk-card" />
          <div className="sk-block sk-card" />
          <div className="sk-block sk-card" />
          <div className="sk-block sk-card" />
        </div>
      )}
      <p className="skeleton-msg">
        {slow
          ? 'Waking up the free telemetry server — first load can take up to a minute…'
          : 'Loading session telemetry…'}
      </p>
    </div>
  )
}
