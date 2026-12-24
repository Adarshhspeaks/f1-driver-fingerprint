import { formatClock } from './telemetry.js'

const SPEEDS = [0.5, 1, 2]

export default function ReplayControls({
  play,
  onTogglePlay,
  time,
  end,
  onScrub,
  speed,
  onSpeedChange,
  showVerdict,
  onToggleVerdict,
}) {
  const progress = end > 0 ? Math.min(100, (time / end) * 100) : 0

  return (
    <div className="replay-controls">
      <button
        type="button"
        className="play-btn"
        onClick={onTogglePlay}
        aria-label={play ? 'Pause replay' : 'Play replay'}
      >
        {play ? (
          <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
            <rect x="3" y="2" width="3.5" height="12" fill="currentColor" />
            <rect x="9.5" y="2" width="3.5" height="12" fill="currentColor" />
          </svg>
        ) : (
          <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
            <polygon points="3,2 14,8 3,14" fill="currentColor" />
          </svg>
        )}
        <span>{play ? 'Pause' : 'Play'}</span>
        <kbd>SPACE</kbd>
      </button>

      <div className="scrub-wrap">
        <input
          type="range"
          className="scrub-bar"
          min={0}
          max={end || 1}
          step={0.01}
          value={Math.min(time, end || 1)}
          onChange={e => onScrub(Number(e.target.value))}
          style={{ '--progress': `${progress}%` }}
          aria-label="Replay timeline"
        />
        <div className="scrub-times">
          <b>{formatClock(time)}</b>
          <span>/ {formatClock(end)}</span>
        </div>
      </div>

      <div className="speed-group" role="group" aria-label="Playback speed">
        {SPEEDS.map(s => (
          <button
            key={s}
            type="button"
            className={`speed-btn ${speed === s ? 'is-active' : ''}`}
            onClick={() => onSpeedChange(s)}
          >
            {s}x
          </button>
        ))}
      </div>

      <button
        type="button"
        className={`btn ghost compact ${showVerdict ? 'is-active' : ''}`}
        onClick={onToggleVerdict}
      >
        {showVerdict ? 'Hide AI' : 'Ask AI'}
      </button>
    </div>
  )
}
