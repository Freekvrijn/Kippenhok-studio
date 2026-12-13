import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { resetDemo, useDemoStore } from '../app/demoStore'
import { roleForPath, roleInfo, type RoleId } from '../app/roles'
import { Banner } from './Banner'
import { Logo } from './Logo'
import { RoleSwitch } from './RoleSwitch'

interface NavItem {
  to: string
  label: string
}

const ROLE_NAV: Record<RoleId, NavItem[]> = {
  klant: [
    { to: '/', label: 'Start' },
    { to: '/advies', label: 'Advies' },
    { to: '/samenstellen', label: 'Samenstellen' },
  ],
  medewerker: [
    { to: '/medewerker', label: 'Aanvragen' },
    { to: '/medewerker/logboek', label: 'Logboek' },
  ],
  beheerder: [{ to: '/beheer', label: 'Catalogus en prijzen' }],
}

const SHARED_NAV: NavItem[] = [
  { to: '/testverslag', label: 'Testverslag' },
  { to: '/over', label: 'Over dit project' },
]

const REPO_URL = 'https://github.com/Freekvrijn/Kippenhok-studio'

export function Layout() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const role = useDemoStore((s) => s.role)
  const setRole = useDemoStore((s) => s.setRole)
  const mainRef = useRef<HTMLElement>(null)
  const firstRender = useRef(true)
  const [resetMelding, setResetMelding] = useState('')

  // De rol volgt uit het adres. Zo klopt de schakelaar ook als je een link direct opent.
  useEffect(() => {
    const pathRole = roleForPath(pathname)
    if (pathRole && pathRole !== role) setRole(pathRole)
  }, [pathname, role, setRole])

  // Na een paginawissel gaat de focus naar de inhoud. Dat helpt bij toetsenbord en schermlezer.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    mainRef.current?.focus()
    window.scrollTo(0, 0)
  }, [pathname])

  function handleReset() {
    const akkoord = window.confirm(
      'Wil je de demo terugzetten naar het begin? Alles wat je in deze browser hebt ingevuld wordt gewist.',
    )
    if (!akkoord) return
    resetDemo()
    navigate('/')
    setResetMelding('De demo is teruggezet naar het begin.')
  }

  const nav = [...ROLE_NAV[role], ...SHARED_NAV]

  return (
    <div className="flex min-h-dvh flex-col">
      <button
        type="button"
        className="no-print sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-10 focus:rounded-control focus:bg-surface focus:px-3 focus:py-2 focus:font-semibold"
        onClick={() => mainRef.current?.focus()}
      >
        Ga naar de inhoud
      </button>

      <Banner />

      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-5xl flex-wrap items-end justify-between gap-x-6 gap-y-3 px-4 pt-3 pb-2">
          <Link to={roleInfo(role).home} className="no-underline" aria-label="Hok-Studio demo, naar de startpagina">
            <Logo />
          </Link>
          <RoleSwitch />
        </div>
        <nav aria-label="Hoofdmenu" className="no-print mx-auto max-w-5xl px-2">
          <ul className="flex gap-1 overflow-x-auto">
            {nav.map((item) => (
              <li key={item.to} className="shrink-0">
                <NavLink
                  to={item.to}
                  end
                  className={({ isActive }) =>
                    `block border-b-3 px-3 py-2.5 text-sm font-semibold no-underline ${
                      isActive ? 'border-accent text-accent' : 'border-transparent text-ink hover:border-line'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <main ref={mainRef} id="inhoud" tabIndex={-1} className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <Outlet />
      </main>

      <footer className="no-print border-t border-line bg-surface">
        <div className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-6 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p>Alles wat je in deze demo doet, blijft in je eigen browser. Vul geen echte gegevens in.</p>
            <p>
              <Link to="/over">Over dit project</Link>
              {' · '}
              <a href={REPO_URL} rel="noreferrer">
                Broncode op GitHub
              </a>
            </p>
          </div>
          <div className="flex flex-col items-start gap-1 sm:items-end">
            <button type="button" className="btn" onClick={handleReset}>
              Demo resetten
            </button>
            <p role="status" className="min-h-5 text-ok">
              {resetMelding}
            </p>
          </div>
        </div>
      </footer>
    </div>
  )
}
