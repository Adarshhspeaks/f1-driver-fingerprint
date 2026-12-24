import { useCallback, useEffect, useState } from 'react'
import { CODES, DRIVERS, get } from './drivers.js'

const TOTAL_ROUNDS = 10

function BlindChart({ lap, field, label, maxFixed }) {
  const vals = lap[field]
  const end = lap.duration || 1
  const max = maxFixed ?? Math.max(1, ...vals)
  const pts = lap.t
    .map((t, i) => `${((t / end) * 1000).toFixed(1)},${(112 - (vals[i] / max) * 102).toFixed(1)}`)
    .join(' ')

  return (
    <div className="blind-chart-card">
      <span>{label}</span>
      <svg viewBox="0 0 1000 120" preserveAspectRatio="none" className="blind-chart-svg">
        <polyline points={pts} fill="none" stroke="#d8dde8" strokeWidth="1.8" vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  )
}

export default function YouVsAi({ races }) {
  const [round, setRound] = useState(1)
  const [score, setScore] = useState({ you: 0, ai: 0 })
  const [challenge, setChallenge] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [userGuess, setUserGuess] = useState(null)
  const [finished, setFinished] = useState(false)

  const loadRandomLap = useCallback(async () => {
    if (!races.length) return
    setLoading(true)
    setError('')
    setUserGuess(null)
    try {
      for (let attempt = 0; attempt < 8; attempt++) {
        const r = races[Math.floor(Math.random() * races.length)]
        const info = await get(`/api/race/${encodeURIComponent(r)}`)
        const available = CODES.filter(d => info[d]?.length > 0)
        if (!available.length) continue
        const driver = available[Math.floor(Math.random() * available.length)]
        const idx = Math.floor(Math.random() * info[driver].length)
        const lap = await get(`/api/lap/${encodeURIComponent(r)}/${driver}/${idx}`)
        setChallenge({ race: r, driver, lap })
        setLoading(false)
        return
      }
      setError('Could not load a random lap. Try again.')
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [races])

  useEffect(() => {
    if (races.length && !challenge && !loading && !finished) {
      loadRandomLap()
    }
  }, [races, challenge, loading, finished, loadRandomLap])

  const submitGuess = pick => {
    if (!challenge || userGuess) return
    setUserGuess(pick)
    const g = challenge.lap.guess
    const aiPick = g.VER > g.PER ? 'VER' : 'PER'
    setScore(s => ({
      you: s.you + (pick === challenge.driver ? 1 : 0),
      ai: s.ai + (aiPick === challenge.driver ? 1 : 0),
    }))
  }

  const nextRound = () => {
    if (round >= TOTAL_ROUNDS) {
      setFinished(true)
      return
    }
    setRound(r => r + 1)
    loadRandomLap()
  }

  const resetGame = () => {
    setRound(1)
    setScore({ you: 0, ai: 0 })
    setFinished(false)
    setChallenge(null)
    loadRandomLap()
  }

  const aiGuess = challenge ? (challenge.lap.guess.VER > challenge.lap.guess.PER ? 'VER' : 'PER') : null
  const aiPct = challenge && aiGuess ? Math.round(challenge.lap.guess[aiGuess] * 100) : 0

  return (
    <section id="you-vs-ai" className="game-section reveal" aria-labelledby="game-title">
      <div className="section-head game-head">
        <div>
          <p className="kicker">Blind Telemetry Challenge</p>
          <h2 id="game-title">You vs AI</h2>
        </div>
        <div className="scoreboard">
          <div className="score-pill">
            <span>ROUND</span>
            <b>{round}/{TOTAL_ROUNDS}</b>
          </div>
          <div className="score-pill">
            <span>YOU</span>
            <b>{score.you}</b>
          </div>
          <div className="score-pill">
            <span>AI</span>
            <b>{score.ai}</b>
          </div>
        </div>
      </div>

      <div className="game-card">
        {finished ? (
          <div className="game-summary">
            <h3>10-Round Match Complete</h3>
            <p className="game-final-score">
              You scored <b>{score.you}/{TOTAL_ROUNDS}</b> · AI scored <b>{score.ai}/{TOTAL_ROUNDS}</b>
            </p>
            <p className="game-verdict-line">
              {score.you > score.ai
                ? 'You beat the Random Forest on blind qualifying telemetry.'
                : score.you < score.ai
                  ? 'The Random Forest took this 10-round match.'
                  : 'All square after 10 blind laps.'}
            </p>
            <button type="button" className="btn" onClick={resetGame}>
              Play Again (10 Rounds)
            </button>
          </div>
        ) : error ? (
          <div className="game-loading">
            <p>{error}</p>
            <button type="button" className="btn" onClick={loadRandomLap}>Retry</button>
          </div>
        ) : loading || !challenge ? (
          <p className="game-loading">Loading blind telemetry lap…</p>
        ) : (
          <>
            <div className="game-meta">
              <span>CIRCUIT: <b>{challenge.race}</b></span>
              <span>DRIVER &amp; LAP TIME: <b>HIDDEN</b></span>
            </div>

            <div className="blind-grid">
              <BlindChart lap={challenge.lap} field="speed" label="Speed (km/h)" />
              <BlindChart lap={challenge.lap} field="throttle" label="Throttle (%)" maxFixed={100} />
              <BlindChart lap={challenge.lap} field="brake" label="Brake (ON/OFF)" maxFixed={100} />
              <BlindChart lap={challenge.lap} field="gear" label="Gear" maxFixed={8} />
            </div>

            {!userGuess ? (
              <div className="game-actions">
                <p>Who drove this lap?</p>
                <div className="guess-btns">
                  <button type="button" className="guess-btn" onClick={() => submitGuess('VER')}>
                    Verstappen (VER)
                  </button>
                  <button type="button" className="guess-btn" onClick={() => submitGuess('PER')}>
                    Pérez (PER)
                  </button>
                </div>
              </div>
            ) : (
              <div className="game-reveal">
                <div className="reveal-grid">
                  <div className="reveal-box">
                    <span>YOUR GUESS</span>
                    <b>{DRIVERS[userGuess].name}</b>
                    <small className={userGuess === challenge.driver ? 'is-ok' : 'is-miss'}>
                      {userGuess === challenge.driver ? '✓ Correct' : '✗ Wrong'}
                    </small>
                  </div>
                  <div className="reveal-box">
                    <span>AI GUESS</span>
                    <b>{DRIVERS[aiGuess].name}</b>
                    <small className={aiGuess === challenge.driver ? 'is-ok' : 'is-miss'}>
                      {aiPct}% {aiPct < 60 ? '(Low confidence) ' : ''}· {aiGuess === challenge.driver ? '✓ Correct' : '✗ Wrong'}
                    </small>
                  </div>
                  <div className="reveal-box">
                    <span>TRUTH</span>
                    <b style={{ color: DRIVERS[challenge.driver].color }}>
                      {DRIVERS[challenge.driver].name} ({challenge.driver})
                    </b>
                    <small>{challenge.lap.duration.toFixed(3)}s</small>
                  </div>
                </div>
                <button type="button" className="btn" onClick={nextRound}>
                  {round >= TOTAL_ROUNDS ? 'See Final Score' : 'Next Round'}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  )
}
