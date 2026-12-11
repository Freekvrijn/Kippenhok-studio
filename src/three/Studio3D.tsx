import { useEffect, useRef, useState } from 'react'
import { formatMeters, type Configuration } from '../core'
import { sizeText } from '../ui/labels'
import { typtInVeld } from '../ui/toetsen'
import { HokStudio, type Camerastand, type Gereedschap } from './HokStudio'
import { SLEEP_TYPE, VLOER_BOVEN, type Onderdeel, type Stand } from './opstelling'

export interface Studio3DProps {
  config: Configuration
  onderdelen: Onderdeel[]
  binnen: boolean
  gekozen: string | null
  vastklikken: boolean
  label: string
  onKies: (id: string | null) => void
  onVerplaats: (id: string, stand: Stand) => void
  onSchaal: (config: Configuration) => void
  onToevoegen: (wat: string, stand: Stand | null) => void
}

const CAMERA: { stand: Camerastand | 'begin'; label: string }[] = [
  { stand: 'begin', label: 'Beginstand' },
  { stand: 'boven', label: 'Boven' },
  { stand: 'voor', label: 'Voor' },
  { stand: 'zij', label: 'Zij' },
]

const GEREEDSCHAP: { id: Gereedschap; label: string; toets: string }[] = [
  { id: 'translate', label: 'Verplaatsen', toets: 'G' },
  { id: 'rotate', label: 'Draaien', toets: 'R' },
  { id: 'scale', label: 'Maat', toets: 'S' },
]

const knop = 'rounded-[0.375rem] border px-2 py-1 text-xs font-semibold shadow-sm disabled:text-muted'
const uit = 'border-line bg-surface/95 text-ink'
const aan = 'border-accent bg-accent text-on-accent'

/** De studio van Jorn in een React-onderdeel. Wordt pas geladen als iemand de 3D-weergave opent. */
export default function Studio3D(props: Studio3DProps) {
  const vak = useRef<HTMLDivElement>(null)
  const studio = useRef<HokStudio | null>(null)
  const laatste = useRef(props)
  const [gereedschap, setGereedschap] = useState<Gereedschap>('translate')
  const [liveMaat, setLiveMaat] = useState<Configuration | null>(null)
  // De uitleg verdwijnt zodra iemand de weergave aanraakt. Dan weet je het al.
  const [uitleg, setUitleg] = useState(true)

  const { config, onderdelen, binnen, gekozen, vastklikken } = props
  const keuze = onderdelen.find((o) => o.id === gekozen)
  // Schalen kan alleen bij het nachthok en de ren. Bij de inrichting valt de studio terug op verplaatsen.
  const actief: Gereedschap = gereedschap === 'scale' && keuze?.inNachthok ? 'translate' : gereedschap

  useEffect(() => {
    laatste.current = props
  })

  useEffect(() => {
    if (!vak.current) return
    const s = new HokStudio(vak.current, {
      kies: (id) => laatste.current.onKies(id),
      verplaats: (id, stand) => laatste.current.onVerplaats(id, stand),
      schaal: (nieuw) => laatste.current.onSchaal(nieuw),
      maatLive: setLiveMaat,
    })
    studio.current = s
    return () => {
      s.dispose()
      studio.current = null
    }
  }, [])

  useEffect(() => {
    studio.current?.bijwerken({ config, onderdelen, binnen, gekozen, vastklikken })
  }, [config, onderdelen, binnen, gekozen, vastklikken])

  useEffect(() => {
    studio.current?.zetGereedschap(actief)
  }, [actief])

  // Sneltoetsen van Jorn: G verplaatsen, R draaien, S maat. Alleen als er iets gekozen is en je niet in een veld typt.
  useEffect(() => {
    const opToets = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || !laatste.current.gekozen) return
      if (typtInVeld(event.target)) return
      const gevonden = GEREEDSCHAP.find((g) => g.toets.toLowerCase() === event.key.toLowerCase())
      if (gevonden) setGereedschap(gevonden.id)
    }
    window.addEventListener('keydown', opToets)
    return () => window.removeEventListener('keydown', opToets)
  }, [])

  const live = liveMaat && keuze ? maatTekst(keuze.id, liveMaat) : null

  return (
    <div
      className="relative h-full w-full"
      onPointerDown={() => setUitleg(false)}
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes(SLEEP_TYPE)) return
        event.preventDefault()
        event.dataTransfer.dropEffect = 'copy'
      }}
      onDrop={(event) => {
        const wat = event.dataTransfer.getData(SLEEP_TYPE)
        if (!wat) return
        event.preventDefault()
        const punt = studio.current?.puntInNachthok(event.clientX, event.clientY) ?? null
        props.onToevoegen(wat, punt && wat === 'zitstok' ? { ...punt, y: VLOER_BOVEN + 0.3 } : punt)
      }}
    >
      <div ref={vak} role="img" aria-label={props.label} className="absolute inset-0 touch-none" />

      {uitleg ? (
        <p className="pointer-events-none absolute top-2 left-2 hidden max-w-[15rem] rounded-[0.375rem] bg-surface/90 px-2 py-1 text-xs text-muted sm:block">
          Klik een onderdeel en sleep het. Sleep de achtergrond om te draaien, scroll om te zoomen.
        </p>
      ) : null}

      {keuze?.verplaatsbaar ? (
        <div role="group" aria-label="Gereedschap" className="absolute top-2 right-2 flex gap-1">
          {GEREEDSCHAP.map((g) => (
            <button
              key={g.id}
              type="button"
              aria-pressed={actief === g.id}
              title={`${g.label} (${g.toets})`}
              disabled={g.id === 'scale' && keuze.inNachthok}
              onClick={() => setGereedschap(g.id)}
              className={`${knop} ${actief === g.id ? aan : uit}`}
            >
              {g.label}
            </button>
          ))}
        </div>
      ) : null}

      {live ? (
        <p role="status" className="absolute top-11 right-2 rounded-[0.375rem] bg-ink/85 px-2 py-1 text-xs font-semibold text-surface">
          {live}
        </p>
      ) : null}

      <div role="group" aria-label="Camera" className="absolute bottom-2 left-2 flex flex-wrap gap-1">
        {CAMERA.map((c) => (
          <button
            key={c.stand}
            type="button"
            className={`${knop} ${uit}`}
            onClick={() => studio.current?.camerastand(c.stand === 'begin' ? (binnen ? 'binnen' : 'schuin') : c.stand)}
          >
            {c.label}
          </button>
        ))}
      </div>
    </div>
  )
}

function maatTekst(id: string, config: Configuration): string | null {
  const { coop, run } = config.dimensions
  if (id === 'nachthok') return `Nachthok ${sizeText(coop.w, coop.d)}, hoogte ${formatMeters(coop.h)}`
  if (id === 'ren') return `Ren ${sizeText(run.w, run.d)}`
  return null
}
