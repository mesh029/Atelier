import Link from 'next/link'

const links = [
  { href: '/study/corzo-capablanca', label: 'Study' },
  { href: '/library', label: 'Import' },
]

export function AppShell({
  children,
  active,
  title,
  intro,
}: {
  children: React.ReactNode
  active?: string
  title?: string
  intro?: string
}) {
  return (
    <main className="library-page">
      <header className="topbar">
        <Link className="brand" href="/" aria-label="Atelier Chess home"><span className="brand-mark">♞</span><span>atelier<span className="brand-dot">.</span></span></Link>
        <nav className="main-nav shell-nav" aria-label="Primary">
          {links.map((link) => (
            <Link key={link.href} href={link.href} className={active === link.href ? 'nav-active' : undefined}>{link.label}</Link>
          ))}
        </nav>
      </header>
      <section className="library-wrap">
        {title ? <><p className="eyebrow">ATELIER</p><h1>{title}</h1></> : null}
        {intro ? <p className="library-intro">{intro}</p> : null}
        {children}
      </section>
    </main>
  )
}
