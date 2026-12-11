import { useEffect, useRef, useState } from 'react'
import type { Configuration, Placement } from '../core'
import { HokStudio, type Camerastand } from './HokStudio'
import { SLEEP_TYPE, VLOER_BOVEN, type Bewerkbaar, type Onderdeel, type Stand } from './opstelling'

export interface Studio3DProps {
  config: Configuration
  onderdelen: Onderdeel[]
  binnen: boolean
  alleenRen: boolean
  bewerkbaar: Bewerkbaar
  gekozen: string | null
  vastklikken: boolean
  label: string
  onKies: (id: string | null) => void
  onVerplaats: (id: string, stand: Stand) => void
  onPlaats: (placement: Placement) => void
  onToevoegen: (wat: string, stand: Stand | null) => void
}

const CAMERA: { stand: Camerastand | 'begin'; label: string }[] = [
  { stand: 'begin', label: 'Beginstand' },
  { stand: 'boven', label: 'Boven' },
  { stand: 'voor', label: 'Voor' },
  { stand: 'zij', label: 'Zij' },
]

const UITLEG: Record<Bewerkbaar, string> = {
  niets: 'Sleep om te draaien, scroll om te zoomen.',
  nachthok: 'Sleep het nachthok langs de ren of erin. Sleep de achtergrond om te draaien.',
  inrichting: 'Sleep een nestkast of zitstok. Sleep de achtergrond om te draaien, scroll om te zoomen.',
}

const knop = 'rounded-[0.375rem] border border-line bg-surface/95 px-2 py-1 text-xs font-semibold text-ink shadow-sm'

/** De studio van Jorn in een React-onderdeel. Wordt pas geladen als iemand de 3D-weergave opent. */
export default function Studio3D(props: Studio3DProps) {
  const vak = useRef<HTMLDivElement>(null)
  const studio = useRef<HokStudio | null>(null)
  const laatste = useRef(props)
  // De uitleg verdwijnt zodra iemand de weergave aanraakt. In een volgende stap komt hij terug, want dan kan er iets anders.
  const [uitlegWeg, setUitlegWeg] = useState<Bewerkbaar | null>(null)

  const { config, onderdelen, binnen, alleenRen, bewerkbaar, gekozen, vastklikken } = props

  useEffect(() => {
    laatste.current = props
  })

  useEffect(() => {
    if (!vak.current) return
    const s = new HokStudio(vak.current, {
      kies: (id) => laatste.current.onKies(id),
      verplaats: (id, stand) => laatste.current.onVerplaats(id, stand),
      plaats: (placement) => laatste.current.onPlaats(placement),
    })
    studio.current = s
    return () => {
      s.dispose()
      studio.current = null
    }
  }, [])

  useEffect(() => {
    studio.current?.bijwerken({ config, onderdelen, binnen, alleenRen, bewerkbaar, gekozen, vastklikken })
  }, [config, onderdelen, binnen, alleenRen, bewerkbaar, gekozen, vastklikken])

  return (
    <div
      className="relative h-full w-full"
      onPointerDown={() => setUitlegWeg(bewerkbaar)}
      onDragOver={(event) => {
        if (bewerkbaar !== 'inrichting' || !event.dataTransfer.types.includes(SLEEP_TYPE)) return
        event.preventDefault()
        event.dataTransfer.dropEffect = 'copy'
      }}
      onDrop={(event) => {
        const wat = event.dataTransfer.getData(SLEEP_TYPE)
        if (!wat || bewerkbaar !== 'inrichting') return
        event.preventDefault()
        const punt = studio.current?.puntInNachthok(event.clientX, event.clientY) ?? null
        props.onToevoegen(wat, punt && wat === 'zitstok' ? { ...punt, y: VLOER_BOVEN + 0.3 } : punt)
      }}
    >
      <div ref={vak} role="img" aria-label={props.label} className="absolute inset-0 touch-none" />

      {uitlegWeg !== bewerkbaar ? (
        <p className="pointer-events-none absolute top-2 left-2 hidden max-w-[16rem] rounded-[0.375rem] bg-surface/90 px-2 py-1 text-xs text-muted sm:block">
          {UITLEG[bewerkbaar]}
        </p>
      ) : null}

      <div role="group" aria-label="Camera" className="absolute bottom-2 left-2 flex flex-wrap gap-1">
        {CAMERA.map((c) => (
          <button
            key={c.stand}
            type="button"
            className={knop}
            onClick={() => studio.current?.camerastand(c.stand === 'begin' ? (binnen ? 'binnen' : 'schuin') : c.stand)}
          >
            {c.label}
          </button>
        ))}
      </div>
    </div>
  )
}
