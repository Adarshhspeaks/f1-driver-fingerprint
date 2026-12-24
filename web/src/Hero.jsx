const STATS = [['73.5%', 'accuracy on unseen races'], ['260', 'qualifying laps'], ['24', 'circuits, 2024']]
export default function Hero() {
  return (
    <header className="hero">
      <p className="kicker">Telemetry × Machine learning</p>
      <h1>Every lap has a <span>signature</span></h1>
      <p>Can a model tell Verstappen from Pérez using only how one lap was driven?</p>
      <a className="btn" href="#lab">Open the lab</a>
      <div className="stats">
        {STATS.map(([n, label]) => <div key={label}><b>{n}</b>{label}</div>)}
      </div>
    </header>
  )
}
