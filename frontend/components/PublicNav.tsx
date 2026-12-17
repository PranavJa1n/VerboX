import { ArrowUpRight, Menu } from 'lucide-react';

export const docs = 'https://github.com/PranavJa1n/VerboX/tree/main/sdk#readme';

export function Brand() {
  return (
    <a className="vx-brand" href="/">
      <img src="/logo.png" alt="" width="38" height="38" />
      VerboX
    </a>
  );
}

export function PublicNav({ signedIn = false }: { signedIn?: boolean }) {
  const links = (
    <>
      <a href="/#playground">Playground</a>
      <a href="/pricing">Pricing</a>
      <a href="/about">About</a>
      <a href={docs} target="_blank" rel="noreferrer">
        Docs <ArrowUpRight size={15} />
      </a>
    </>
  );
  return (
    <header className="vx-nav vx-width">
      <Brand />
      <nav className="vx-links">{links}</nav>
      <div className="flex items-center gap-5">
        {signedIn ? (
          <a className="vx-btn small" href="/">
            Dashboard
          </a>
        ) : (
          <>
            <a href="/login" className="vx-login">
              Log in
            </a>
            <a className="vx-btn small" href="/login?mode=signup">
              Get started <ArrowUpRight size={16} />
            </a>
          </>
        )}
        <details className="vx-menu">
          <summary aria-label="Open navigation">
            <Menu size={20} />
          </summary>
          <nav>
            {links}
            {!signedIn && <a href="/login">Log in</a>}
          </nav>
        </details>
      </div>
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="vx-footer vx-width">
      <Brand />
      <span>© 2026 VerboX</span>
      <a href="/pricing">Pricing</a>
      <a href={docs}>SDK docs</a>
      <a href="https://pypi.org/project/verbox/">PyPI</a>
      <a href="/about">About</a>
    </footer>
  );
}
