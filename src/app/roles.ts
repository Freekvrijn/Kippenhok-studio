export type RoleId = 'klant' | 'medewerker' | 'beheerder'

export interface RoleInfo {
  id: RoleId
  label: string
  home: string
  uitleg: string
}

/** Demo-rollen. Er is geen echte inlog: je kiest zelf vanuit welke rol je kijkt. */
export const ROLES: readonly RoleInfo[] = [
  { id: 'klant', label: 'Klant', home: '/advies', uitleg: 'Advies vragen, een hok samenstellen en een offerte aanvragen.' },
  {
    id: 'medewerker',
    label: 'Medewerker',
    home: '/medewerker',
    uitleg: 'Aanvragen controleren en offertes goedkeuren of tegenhouden.',
  },
  { id: 'beheerder', label: 'Beheerder', home: '/beheer', uitleg: 'Catalogus, prijslijst en cijfers bekijken.' },
]

/** Pagina's die bij elke rol horen, zoals het testverslag. Daar blijft de laatst gekozen rol staan. */
const SHARED_PATHS = ['/over', '/testverslag']

/** Pagina's van de klant. */
const CUSTOMER_PATHS = ['/advies', '/samenstellen', '/aanvraag', '/offerte']

const under = (pathname: string, base: string) => pathname === base || pathname.startsWith(`${base}/`)

/** Welke rol hoort bij dit pad? Geeft null bij gedeelde of onbekende pagina's. */
export function roleForPath(pathname: string): RoleId | null {
  if (under(pathname, '/medewerker')) return 'medewerker'
  if (under(pathname, '/beheer')) return 'beheerder'
  if (SHARED_PATHS.some((p) => under(pathname, p))) return null
  if (pathname === '/' || CUSTOMER_PATHS.some((p) => under(pathname, p))) return 'klant'
  return null
}

export function roleInfo(id: RoleId): RoleInfo {
  return ROLES.find((r) => r.id === id) ?? ROLES[0]!
}
