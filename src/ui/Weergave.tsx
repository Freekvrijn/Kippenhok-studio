import { Component, Suspense, lazy, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { findModel, formatMeters, type Configuration, type Range } from '../core'
import {
  bibliotheek,
  dupliceer,
  isVerplaatst,
  kanToevoegen,
  maakOnderdelen,
  SLEEP_TYPE,
  verwijder,
  voegToe,
  type Onderdeel,
  type Opstelling,
  type Stand,
  type Wijziging,
} from '../three/opstelling'
import { sizeText } from './labels'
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

type Modus = '3d' | 'binnen' | '2d'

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

function omschrijving(o: Onderdeel, config: Configuration): string {
  const { coop, run } = config.dimensions
  if (o.id === 'nachthok') return `${sizeText(coop.w, coop.d)}, hoogte ${formatMeters(coop.h)}`
  if (o.id === 'ren') return sizeText(run.w, run.d)
  if (o.soort === 'nestkast') return `van ${config.parts.nest_boxes}, voor 3 kippen`
  if (o.soort === 'zitstok') return `van ${config.parts.perches}, 100 cm`
  return 'Extra, zit vast aan het nachthok'
}

function waarden(range: Range): number[] {
  const uit: number[] = []
  for (let v = range.min; v <= range.max; v += range.step) uit.push(v)
  return uit
}

/**
 * Weergave van het ontwerp: de 3D-studio (gebaseerd op de Hok-Studio van Jorn), de binnenkant en de 2D-plattegrond.
 * `binnen`: bij de stap over de inrichting kijkt de 3D-weergave vanzelf in het nachthok.
 * Alles wat je in de studio doet, gaat via `studio.wijzig` naar hetzelfde ontwerp als de stappen.
 */
export function Weergave({ config, binnen = false, studio }: { config: Configuration; binnen?: boolean; studio: StudioKoppeling }) {
  const [webgl] = useState(hasWebGL)
  const [modus, setModus] = useState<Modus>(webgl ? (binnen ? 'binnen' : '3d') : '2d')
  const [gekozen, setGekozen] = useState<string | null>(null)
  const [groot, setGroot] = useState(false)
  const [vastklikken, setVastklikken] = useState(true)
  const toon3D = webgl && modus !== '2d'
  const { opstelling } = studio

  const onderdelen = useMemo(() => maakOnderdelen(config, opstelling), [config, opstelling])
  // Verdwijnt het gekozen onderdeel (bijvoorbeeld minder nestkasten in stap 4), dan is er vanzelf niets meer gekozen.
  const keuze = toon3D ? (onderdelen.find((o) => o.id === gekozen) ?? null) : null
  const model = findModel(config.model_id)

  // Wisselt de stap, dan volgt de 3D-weergave mee. Heeft iemand zelf de plattegrond gekozen, dan blijft die staan.
  useEffect(() => {
    if (!webgl) return
    setModus((huidig) => (huidig === '2d' ? huidig : binnen ? 'binnen' : '3d'))
  }, [binnen, webgl])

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
    // De inrichting staat in het nachthok. Kijk dan naar binnen, anders zie je niets gebeuren.
    if ((wat === 'nestkast' || wat === 'zitstok') && modus === '3d') setModus('binnen')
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

  function zetMaat(change: (d: Configuration) => void) {
    const next = structuredClone(config)
    change(next)
    studio.wijzig(next, opstelling)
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
        if (keuze) setGekozen(null)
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

  const maatKeuze = (id: string, label: string, range: Range, value: number, set: (d: Configuration, v: number) => void) => (
    <label className="flex items-center gap-1 text-sm">
      <span className="text-muted">{label}</span>
      <select id={id} value={value} onChange={(e) => zetMaat((d) => set(d, Number(e.target.value)))} className="min-h-9 rounded-control border border-line bg-surface px-1.5">
        {waarden(range).map((v) => (
          <option key={v} value={v}>
            {formatMeters(v)}
          </option>
        ))}
      </select>
    </label>
  )

  return (
    <figure
      data-groot={groot ? '' : undefined}
      aria-label={groot ? 'Hok-Studio, grote weergave' : undefined}
      className={groot ? 'fixed inset-0 z-50 m-0 flex flex-col gap-2 bg-paper p-3' : 'card space-y-2 p-3'}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label="Weergave kiezen" className="inline-flex rounded-control border border-line bg-surface p-0.5">
          {knop('3d', '3D', !webgl)}
          {knop('binnen', 'Binnenkant', !webgl)}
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
                binnen={modus === 'binnen'}
                gekozen={keuze?.id ?? null}
                vastklikken={vastklikken}
                label={`${modus === 'binnen' ? 'Binnenkant van het nachthok in 3D, zonder voorwand en dak' : '3D-weergave van je hok'}. ${beschrijving}`}
                onKies={setGekozen}
                onVerplaats={verplaats}
                onSchaal={(nieuw) => studio.wijzig(nieuw, opstelling)}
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
          <p className="mr-auto text-sm">
            <span className="font-semibold">{keuze.naam}</span> <span className="text-muted">{omschrijving(keuze, config)}</span>
          </p>
          {keuze.id === 'nachthok' && model ? (
            <>
              {maatKeuze('studio-hok-b', 'B', model.coop.w, config.dimensions.coop.w, (d, v) => (d.dimensions.coop.w = v))}
              {maatKeuze('studio-hok-d', 'D', model.coop.d, config.dimensions.coop.d, (d, v) => (d.dimensions.coop.d = v))}
              {maatKeuze('studio-hok-h', 'H', model.coop.h, config.dimensions.coop.h, (d, v) => (d.dimensions.coop.h = v))}
            </>
          ) : null}
          {keuze.id === 'ren' && model ? (
            <>
              {maatKeuze('studio-ren-b', 'B', model.run.w, config.dimensions.run.w, (d, v) => (d.dimensions.run.w = v))}
              {maatKeuze('studio-ren-d', 'D', model.run.d, config.dimensions.run.d, (d, v) => (d.dimensions.run.d = v))}
            </>
          ) : null}
          {keuze.verplaatsbaar ? (
            <>
              <button type="button" className={klein} aria-label="15 graden linksom draaien" onClick={() => verplaats(keuze.id, { ...keuze.stand, rot: keuze.stand.rot + GRADEN_15 })}>
                <span aria-hidden="true" className="text-lg leading-none">↺</span>
              </button>
              <button type="button" className={klein} aria-label="15 graden rechtsom draaien" onClick={() => verplaats(keuze.id, { ...keuze.stand, rot: keuze.stand.rot - GRADEN_15 })}>
                <span aria-hidden="true" className="text-lg leading-none">↻</span>
              </button>
            </>
          ) : null}
          {keuze.dupliceerbaar ? (
            <button type="button" className={klein} title="Dupliceren (Ctrl+D)" onClick={dupliceren}>
              Dupliceren
            </button>
          ) : null}
          {keuze.verwijderbaar ? (
            <button type="button" className={klein} title="Verwijderen (Delete)" onClick={verwijderen}>
              Verwijderen
            </button>
          ) : (
            <span className="text-xs text-muted">Hoort bij elk model</span>
          )}
          <button type="button" className={klein} aria-label="Niets meer kiezen" title="Escape" onClick={() => setGekozen(null)}>
            <span aria-hidden="true">✕</span>
          </button>
        </div>
      ) : (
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
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <p className="text-xs text-muted">
              {toon3D ? 'Klik of sleep naar het hok. ' : 'Klik om toe te voegen. '}Alleen onderdelen uit de prijslijst, dus de prijs rekent meteen mee.
            </p>
            {toon3D ? (
              <div className="flex items-center gap-3 text-xs">
                <label className="flex cursor-pointer items-center gap-1.5">
                  <input type="checkbox" checked={vastklikken} onChange={(e) => setVastklikken(e.target.checked)} className="accent-[var(--color-accent)]" />
                  Vastklikken op raster
                </label>
                {Object.keys(opstelling).length > 0 ? (
                  <button type="button" className="font-semibold text-accent underline" onClick={() => studio.wijzig(config, {})}>
                    Standaardopstelling
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      )}

      {!webgl ? <p className="text-sm">Je browser kan geen 3D tonen. Je ziet de plattegrond. Prijs en aanvragen werken gewoon.</p> : null}
      <figcaption className={groot ? 'sr-only' : 'sr-only text-sm text-muted lg:not-sr-only'}>
        {beschrijving}{' '}
        {modus === 'binnen'
          ? 'Binnenkant: de voorwand en het dak zijn weggelaten. Je ziet de nestkasten, de zitstokken en het deurtje.'
          : toon3D
            ? 'De pootjes, de loopplank en de hoogte van de ren zijn een aanname.'
            : isVerplaatst(opstelling)
              ? 'De plattegrond toont nachthok en ren naast elkaar, ook als je ze in 3D anders hebt neergezet.'
              : 'Wit vierkant: nestkast. Oranje streep: zitstok.'}
      </figcaption>
    </figure>
  )
}
