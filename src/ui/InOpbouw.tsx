import type { ReactNode } from 'react'

/** Eerlijke melding voor onderdelen die nog niet gebouwd zijn. Zo lijkt niets af dat het niet is. */
export function InOpbouw({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-card border border-dashed border-line bg-surface p-5">
      <p className="eyebrow">Nog niet gebouwd</p>
      <div className="mt-2 space-y-2 text-ink">{children}</div>
    </div>
  )
}
