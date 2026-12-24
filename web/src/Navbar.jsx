const TABS = [
  ['home', 'Home'],
  ['replay', 'Replay'],
  ['telemetry', 'Telemetry'],
  ['you-vs-ai', 'You vs AI'],
  ['model', 'Model'],
]

export default function Navbar({ view, onNavigate }) {
  return (
    <header className="top-nav">
      <div className="nav-inner">
        <a
          className="nav-brand"
          href="#home"
          onClick={e => { e.preventDefault(); onNavigate('home') }}
        >
          <img src="/favicon.svg" alt="" width="26" height="26" className="brand-logo" />
          APEX <span>ID</span>
        </a>

        <nav className="nav-tabs" aria-label="Primary navigation">
          {TABS.map(([id, label]) => (
            <a
              key={id}
              href={`#${id}`}
              className={`nav-tab ${view === id ? 'is-active' : ''}`}
              aria-current={view === id ? 'page' : undefined}
              onClick={e => { e.preventDefault(); onNavigate(id) }}
            >
              {label}
            </a>
          ))}
        </nav>

        <a
          className="nav-gh"
          href="https://github.com/Adarshhspeaks/f1-driver-fingerprint"
          target="_blank"
          rel="noreferrer"
        >
          GitHub ↗
        </a>
      </div>
    </header>
  )
}
