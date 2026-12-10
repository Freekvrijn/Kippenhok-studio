import { Component, Suspense, lazy, useState, type ReactNode } from 'react'
import type { Configuration } from '../core'
import { Schets2D, schetsBeschrijving } from './Schets2D'

// De 3D-code is groot. Hij wordt pas geladen als iemand de 3D-weergave opent.
const Hok3D = lazy(() => import('../three/Hok3D'))

/** Kan deze browser WebGL tonen? Zo niet, dan alleen de 2D-plattegrond (B9). */
export function hasWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'))
  } catch {
    return false
  }
}

/** Valt de 3D-weergave toch om, dan tonen we de plattegrond in plaats van een lege plek. */
class TerugvalBijFout extends Component<{ fallback: ReactNode; children: ReactNode }, { fout: boolean }> {
  state = { fout: false }
  static getDerivedStateFromError() {
    return { fout: true }
  }
  render() {
    return this.state.fout ? this.props.fallback : this.props.children
  }
}

/** Weergave van het ontwerp: 3D als het kan, met een knop naar de 2D-plattegrond op schaal. */
export function Weergave({ config }: { config: Configuration }) {
  const [webgl] = useState(hasWebGL)
  const [modus, setModus] = useState<'3d' | '2d'>(webgl ? '3d' : '2d')
  const toon3D = webgl && modus === '3d'
  const beschrijving = schetsBeschrijving(config)
  const plattegrond = <Schets2D config={config} bare />

  const knop = (id: '3d' | '2d', label: string, disabled = false) => (
    <button
      type="button"
      aria-pressed={modus === id}
      disabled={disabled}
      onClick={() => setModus(id)}
      className={`rounded-[0.375rem] px-3 py-1.5 text-sm font-semibold ${
        modus === id ? 'bg-accent text-on-accent' : 'text-ink disabled:text-muted'
      }`}
    >
      {label}
    </button>
  )

  return (
    <figure className="card space-y-2 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label="Weergave kiezen" className="inline-flex rounded-control border border-line bg-surface p-0.5">
          {knop('3d', '3D', !webgl)}
          {knop('2d', 'Plattegrond')}
        </div>
        <p className="text-xs text-muted">{toon3D ? 'Sleep om te draaien, knijp of scroll om te zoomen.' : 'Op schaal, met maten.'}</p>
      </div>
      <div className="h-[30vh] min-h-48 overflow-hidden rounded-control bg-paper lg:h-[24rem]">
        {toon3D ? (
          <TerugvalBijFout fallback={plattegrond}>
            <Suspense fallback={<p className="p-4 text-sm text-muted">3D-weergave laden…</p>}>
              <Hok3D config={config} label={`3D-weergave van je hok. ${beschrijving}`} />
            </Suspense>
          </TerugvalBijFout>
        ) : (
          plattegrond
        )}
      </div>
      {!webgl ? <p className="text-sm">Je browser kan geen 3D tonen. Je ziet de plattegrond. Prijs en aanvragen werken gewoon.</p> : null}
      <figcaption className="sr-only text-sm text-muted lg:not-sr-only">
        {beschrijving} {toon3D ? 'De hoogte van de ren is een aanname.' : 'Wit vierkant: nestkast. Oranje streep: zitstok.'}
      </figcaption>
    </figure>
  )
}
