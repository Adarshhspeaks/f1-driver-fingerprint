const STEPS = [
  {
    num: '01',
    title: 'Data',
    body: '260 qualifying quick laps from the 2024 season via OpenF1 for Verstappen (VER) and Pérez (PER). Pit-out laps and laps slower than 107% of session best are filtered out. Majority-class baseline: 56.2%.',
  },
  {
    num: '02',
    title: 'Features',
    body: 'Each lap is summarized from raw speed, throttle, brake, and gear telemetry. Features are centered by circuit mean so the model focuses on driver behaviour rather than track layout.',
  },
  {
    num: '03',
    title: 'Leave-One-Race-Out Test',
    body: 'A 300-tree Random Forest is trained on 23 circuits and tested on the 1 unseen circuit, repeated across all 24 rounds. Result: 73.5% accuracy (73.3% balanced accuracy) vs 56.2% baseline.',
  },
  {
    num: '04',
    title: 'Limitations',
    body: 'Telemetry reflects more than pure driving style — pace differences, car setup choices, track evolution, and traffic can all shift throttle, braking, and speed signatures.',
  },
]

export default function HowItWorks() {
  return (
    <section id="how-it-works" className="how-section reveal" aria-labelledby="how-title">
      <div className="section-head">
        <p className="kicker">Methodology</p>
        <h2 id="how-title">How it works</h2>
      </div>

      <div className="how-grid">
        {STEPS.map(step => (
          <article key={step.num} className="how-card">
            <span className="how-num">{step.num}</span>
            <h3>{step.title}</h3>
            <p>{step.body}</p>
          </article>
        ))}
      </div>
    </section>
  )
}
