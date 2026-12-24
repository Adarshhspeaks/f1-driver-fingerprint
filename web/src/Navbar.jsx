export default function Navbar() {
  return (
    <nav className="top-nav" aria-label="Primary navigation">
      <div className="nav-inner">
        <a className="nav-brand" href="#top">
          <span className="brand-dot" aria-hidden="true" />
          APEX <span>ID</span>
        </a>
        <div className="nav-links">
          <a href="#lab">Lab</a>
          <a href="#how-it-works">How it works</a>
          <a
            href="https://github.com/Adarshhspeaks/f1-driver-fingerprint"
            target="_blank"
            rel="noreferrer"
          >
            GitHub
          </a>
        </div>
      </div>
    </nav>
  )
}
