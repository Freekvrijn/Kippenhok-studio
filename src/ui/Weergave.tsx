import { Component, Suspense, lazy, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { type Configuration, type Placement } from '../core'
import {
  bibliotheek,
  dupliceer,
  heeftEigenPlekken,
  kanSlepen,
  kanToevoegen,
  maakOnderdelen,
  SLEEP_TYPE,
  verwijder,
  voegToe,
  type Bewerkbaar,
  type Opstelling,
  type Stand,
  type Wijziging,
} from '../three/opstelling'
import { Schets2D, schetsBeschrijving } from './Schets2D'
import { typtInVeld } from './toetsen'

// De 3D-code is groot. Hij wordt pas geladen als iemand de 3D-weergave opent.
const Studio3D = lazy(() => import('../three/Studio3D'))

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

type Modus = '3d' | '2d'

/** Koppeling tussen de studio en het ontwerp in de configurator. */
export interface StudioKoppeling {
  opstelling: Opstelling
  /** Ontwerp en opstelling samen, zodat ongedaan maken ze ook samen terugzet. */
  wijzig: (config: Configuration, opstelling: Opstelling) => void
  ongedaanMaken: () => void
  opnieuwDoen: () => void
  kanOngedaan: boolean
  kanOpnieuw: boolean
  /** Voor de grote weergave, waar de prijs anders uit beeld is. */
  prijs: string
}

const GRADEN_15 = Math.PI / 12

/** Wat de weergave in een stap laat zien en wat je er mag slepen. */
export interface Stapweergave {
  /** Stap Ren: alleen de ren, zonder nachthok. */
  alleenRen?: boolean
  bewerkbaar?: Bewerkbaar
}

/**
 * Weergave van het ontwerp: de 3D-studio (gebaseerd op de Hok-Studio van Jorn), de binnenkant en de 2D-plattegrond.
 * Je bouwt stap voor stap. Per stap is in 3D alleen het onderdeel van die stap te slepen (`bewerkbaar`).
 * Bij de inrichting kijkt de 3D-weergave vanzelf in het nachthok.
 * Alles wat je in de studio doet, gaat via `studio.wijzig` naar hetzelfde ontwerp als de stappen.
 */
export function Weergave({ config, studio, alleenRen = false, bewerkbaar = 'niets' }: { config: Configuration; studio: StudioKoppeling } & Stapweergave) {
  const binnen = bewerkbaar === 'inrichting'
  const [webgl] = useState(hasWebGL)
  const [modus, setModus] = useState<Modus>(webgl ? '3d' : '2d')
  const [gekozen, setGekozen] = useState<string | null>(null)
  const [groot, setGroot] = useState(false)
  const toon3D = webgl && modus !== '2d'
  const { opstelling } = studio

  const onderdelen = useMemo(() => maakOnderdelen(config, opstelling), [config, opstelling])
  // Alleen wat je in deze stap mag slepen, kan gekozen zijn. Verdwijnt het (minder nestkasten, een andere stap), dan is er niets meer gekozen.
  const gekozenOnderdeel = toon3D ? (onderdelen.find((o) => o.id === gekozen && kanSlepen(o, bewerkbaar)) ?? null) : null
  // De balk onder de weergave is er alleen voor de inrichting. Het nachthok plaats je met de knoppen bij de stap.
  const keuze = gekozenOnderdeel?.inNachthok ? gekozenOnderdeel : null

  // Grote weergave: de pagina scrolt niet mee.
  useEffect(() => {
    if (!groot) return
    const oud = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = oud
    }
  }, [groot])

  function pasToe(w: Wijziging | null) {
    if (!w) return
    studio.wijzig(w.config, w.opstelling)
    setGekozen(w.id)
  }

  function toevoegen(wat: string, stand?: Stand | null) {
    pasToe(voegToe(config, opstelling, wat, stand ?? undefined))
  }

  function verwijderen() {
    if (keuze?.verwijderbaar) pasToe(verwijder(config, opstelling, keuze.id))
  }

  function dupliceren() {
    if (keuze) pasToe(dupliceer(config, opstelling, keuze))
  }

  function verplaats(id: string, stand: Stand) {
    studio.wijzig(config, { ...opstelling, [id]: stand })
  }

  function plaats(placement: Placement) {
    studio.wijzig({ ...config, placement }, opstelling)
  }

  // Sneltoetsen van Jorn: Ctrl+Z, Ctrl+Shift+Z, Ctrl+D, Delete en Escape. Niet als je in een veld typt.
  const opToets = useRef<(event: KeyboardEvent) => void>(() => {})
  useEffect(() => {
    opToets.current = (event) => {
      if (typtInVeld(event.target)) return
      const mod = event.ctrlKey || event.metaKey
      const toets = event.key.toLowerCase()
      if (mod && (toets === 'z' || toets === 'y')) {
        event.preventDefault()
        if (toets === 'y' || event.shiftKey) studio.opnieuwDoen()
        else studio.ongedaanMaken()
      } else if (mod && toets === 'd' && keuze?.dupliceerbaar) {
        event.preventDefault()
        dupliceren()
      } else if ((event.key === 'Delete' || event.key === 'Backspace') && keuze?.verwijderbaar) {
        event.preventDefault()
        verwijderen()
      } else if (event.key === 'Escape') {
        if (gekozenOnderdeel) setGekozen(null)
        else if (groot) setGroot(false)
      }
    }
  })
  useEffect(() => {
    const luister = (event: KeyboardEvent) => opToets.current(event)
    window.addEventListener('keydown', luister)
    return () => window.removeEventListener('keydown', luister)
  }, [])

  const beschrijving = schetsBeschrijving(config)
  const plattegrond = <Schets2D config={config} bare />

  const knop = (id: Modus, label: string, disabled = false) => (
    <button
      type="button"
      aria-pressed={modus === id}
      disabled={disabled}
      onClick={() => setModus(id)}
      className={`rounded-[0.375rem] px-3 py-1.5 text-sm font-semibold ${modus === id ? 'bg-accent text-on-accent' : 'text-ink disabled:text-muted'}`}
    >
      {label}
    </button>
  )

  const klein = 'inline-flex min-h-9 items-center justify-center rounded-control border border-line bg-surface px-2.5 text-sm font-semibold text-ink hover:border-accent disabled:cursor-not-allowed disabled:text-muted disabled:hover:border-line'

  return (
    <figure
      data-groot={groot ? '' : undefined}
      aria-label={groot ? 'Hok-Studio, grote weergave' : undefined}
      className={groot ? 'fixed inset-0 z-50 m-0 flex flex-col gap-2 bg-paper p-3' : 'card space-y-2 p-3'}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label="Weergave kiezen" className="inline-flex rounded-control border border-line bg-surface p-0.5">
          {knop('3d', '3D', !webgl)}
          {knop('2d', 'Plattegrond')}
        </div>
        {groot ? (
          <p className="text-sm">
            <span className="text-muted">Indicatieprijs </span>
            <span className="font-bold tabular-nums">{studio.prijs}</span>
          </p>
        ) : null}
        <div className="flex items-center gap-1">
          <button type="button" className={klein} aria-label="Ongedaan maken" title="Ongedaan maken (Ctrl+Z)" disabled={!studio.kanOngedaan} onClick={studio.ongedaanMaken}>
            <span aria-hidden="true" className="text-lg leading-none">↶</span>
          </button>
          <button type="button" className={klein} aria-label="Opnieuw doen" title="Opnieuw doen (Ctrl+Shift+Z)" disabled={!studio.kanOpnieuw} onClick={studio.opnieuwDoen}>
            <span aria-hidden="true" className="text-lg leading-none">↷</span>
          </button>
          {webgl ? (
            <button type="button" className={klein} aria-pressed={groot} onClick={() => setGroot(!groot)}>
              {groot ? 'Verkleinen' : 'Vergroten'}
            </button>
          ) : null}
        </div>
      </div>

      <div className={groot ? 'min-h-0 flex-1 overflow-hidden rounded-control bg-paper' : 'h-[30vh] min-h-48 overflow-hidden rounded-control bg-paper lg:h-[26rem]'}>
        {toon3D ? (
          <TerugvalBijFout fallback={plattegrond}>
            <Suspense fallback={<p className="p-4 text-sm text-muted">3D-weergave laden…</p>}>
              <Studio3D
                config={config}
                onderdelen={onderdelen}
                binnen={binnen}
                alleenRen={alleenRen}
                bewerkbaar={bewerkbaar}
                gekozen={gekozenOnderdeel?.id ?? null}
                vastklikken
                label={`${binnen ? 'Binnenkant van het nachthok in 3D, zonder voorwand en dak' : alleenRen ? '3D-weergave van de ren' : '3D-weergave van je hok'}. ${beschrijving}`}
                onKies={setGekozen}
                onVerplaats={verplaats}
                onPlaats={plaats}
                onToevoegen={toevoegen}
              />
            </Suspense>
          </TerugvalBijFout>
        ) : (
          plattegrond
        )}
      </div>

      {keuze ? (
        <div className="flex flex-wrap items-center gap-2 rounded-control border border-accent bg-accent-soft p-2" aria-label="Gekozen onderdeel" role="group">
          <p className="mr-auto text-sm font-semibold">{keuze.naam}</p>
          <button type="button" className={klein} aria-label="15 graden linksom draaien" onClick={() => verplaats(keuze.id, { ...keuze.stand, rot: keuze.stand.rot + GRADEN_15 })}>
            <span aria-hidden="true" className="text-lg leading-none">↺</span>
          </button>
          <button type="button" className={klein} aria-label="15 graden rechtsom draaien" onClick={() => verplaats(keuze.id, { ...keuze.stand, rot: keuze.stand.rot - GRADEN_15 })}>
            <span aria-hidden="true" className="text-lg leading-none">↻</span>
          </button>
          <button type="button" className={klein} title="Verwijderen (Delete)" onClick={verwijderen}>
            Verwijderen
          </button>
          <button type="button" className={klein} aria-label="Niets meer kiezen" title="Escape" onClick={() => setGekozen(null)}>
            <span aria-hidden="true">✕</span>
          </button>
        </div>
      ) : binnen ? (
        <div className={`space-y-1 ${groot ? '' : 'hidden sm:block'}`}>
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <span className="shrink-0 text-sm font-semibold">Onderdelen</span>
            {bibliotheek().map((item) => {
              const kan = kanToevoegen(config, item.wat)
              const toelichting = kan ? item.uitleg : item.wat.startsWith('DEMO-') ? 'zit erin' : 'maximaal 10'
              return (
                <button
                  key={item.wat}
                  type="button"
                  aria-label={`${item.naam} toevoegen (${toelichting.toLowerCase()})`}
                  title={`${item.naam}: ${toelichting.toLowerCase()}`}
                  draggable={kan && toon3D}
                  disabled={!kan}
                  onDragStart={(event) => {
                    event.dataTransfer.setData(SLEEP_TYPE, item.wat)
                    event.dataTransfer.effectAllowed = 'copy'
                  }}
                  onClick={() => toevoegen(item.wat)}
                  className={`${klein} shrink-0 gap-1 ${kan && toon3D ? 'cursor-grab active:cursor-grabbing' : ''}`}
                >
                  <span aria-hidden="true">+</span>
                  {item.kort}
                  {kan ? null : <span className="text-xs font-normal">({toelichting})</span>}
                </button>
              )
            })}
          </div>
          {heeftEigenPlekken(opstelling) ? (
            <button type="button" className="text-xs font-semibold text-accent underline" onClick={() => studio.wijzig(config, {})}>
              Standaardopstelling
            </button>
          ) : null}
        </div>
      ) : null}

      {!webgl ? <p className="text-sm">Je browser kan geen 3D tonen. Je ziet de plattegrond. Prijs en aanvragen werken gewoon.</p> : null}
    </figure>
  )
}
