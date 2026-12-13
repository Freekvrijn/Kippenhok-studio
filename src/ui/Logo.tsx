/**
 * Plaatshouder-logo (regel R8). Geen logo, kleuren of beeld van Kippenhuis.nl.
 * Het woord "demo" hoort bij het logo, zodat het ook in een screenshot zichtbaar is.
 */
export function Logo() {
  return (
    <span className="inline-flex items-center gap-2">
      <svg aria-hidden="true" viewBox="0 0 32 32" className="h-8 w-8 shrink-0">
        <rect width="32" height="32" rx="7" className="fill-accent" />
        <path d="M6 16 16 7l10 9v9H6z" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinejoin="round" />
        <rect x="13" y="18" width="6" height="7" rx="1" fill="#fff" />
      </svg>
      <span className="text-lg font-bold tracking-tight text-ink">Hok-Studio</span>{' '}
      <span className="rounded-full border border-line bg-paper px-2 py-0.5 text-xs font-semibold text-muted">demo</span>
    </span>
  )
}
