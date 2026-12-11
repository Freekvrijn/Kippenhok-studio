import { useId } from 'react'
import { footprint, formatMeters, planLayout, type Configuration, type PlanLayout, type PlanRect } from '../core'
import { countLabel, placementText, sizeText } from './labels'

/** Tekstuele beschrijving van de schets. Ook bruikbaar zonder plaatje (B9). */
export function schetsBeschrijving(config: Configuration): string {
  const { coop, run } = config.dimensions
  const outer = footprint(config)
  return (
    `Plattegrond op schaal. Nachthok ${sizeText(coop.w, coop.d)}, hoogte ${formatMeters(coop.h)}. ` +
    `Ren ${sizeText(run.w, run.d)}. Plek van het nachthok: ${placementText(config).toLowerCase()}. Samen ${sizeText(outer.w, outer.d)}. ` +
    `${countLabel(config.parts.nest_boxes, 'nestkast', 'nestkasten')} en ${countLabel(config.parts.perches, 'zitstok', 'zitstokken')}.`
  )
}

const overlapt = (a: PlanRect, b: PlanRect) => a.x < b.x + b.w && b.x < a.x + a.w && a.z < b.z + b.d && b.z < a.z + a.d

/**
 * Het nachthok wordt getekend in zijn eigen maten: breedte van links naar rechts, achterwand boven, kipdeur rechts.
 * Deze transformatie draait en spiegelt dat naar de plek in de plattegrond, net als in de 3D-studio.
 */
function hokTransform(coop: PlanLayout['coop'], c: PlanRect): string {
  if (coop.turned && coop.mirrored) return `translate(${c.x + c.w} ${c.z + c.d}) rotate(90) scale(-1 1)`
  if (coop.turned) return `translate(${c.x + c.w} ${c.z}) rotate(90)`
  if (coop.mirrored) return `translate(${c.x + c.w} ${c.z}) scale(-1 1)`
  return `translate(${c.x} ${c.z})`
}

/** Het deel van de ren dat vrij is als het nachthok erin staat. Daar komt het woord "Ren". */
function vrijInRen(plan: PlanLayout, r: PlanRect, c: PlanRect): PlanRect {
  if (plan.placement.mode !== 'binnen') return r
  switch (plan.placement.side) {
    case 'links':
      return { ...r, x: c.x + c.w, w: r.x + r.w - (c.x + c.w) }
    case 'rechts':
      return { ...r, w: c.x - r.x }
    case 'achter':
      return { ...r, z: c.z + c.d, d: r.z + r.d - (c.z + c.d) }
    case 'voor':
      return { ...r, d: c.z - r.z }
  }
}

/**
 * 2D-plattegrond van nachthok en ren, op schaal en met maten.
 * De tekening rekent in millimeters en gebruikt dezelfde opstelling als de buitenmaat en de 3D-studio (planLayout).
 */
export function Schets2D({ config, bare = false }: { config: Configuration; bare?: boolean }) {
  // useId kan tekens bevatten die in url(#...) niet werken. Daarom alleen letters, cijfers, - en _.
  const id = `schets${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const { coop, run } = config.dimensions
  const plan = planLayout(config)
  const W = plan.bounds.w
  const D = plan.bounds.d
  // Alles verschuiven, zodat de linkerbovenhoek van de buitenmaat op (0, 0) ligt.
  const R: PlanRect = { x: plan.run.x - plan.bounds.x, z: plan.run.z - plan.bounds.z, w: run.w, d: run.d }
  const C: PlanRect = { x: plan.coop.x - plan.bounds.x, z: plan.coop.z - plan.bounds.z, w: plan.coop.w, d: plan.coop.d }
  const u = Math.max(W, D) / 40
  const font = u * 2.4
  const pad = font * 2.1
  const tick = u * 0.7

  const nests = Math.min(config.parts.nest_boxes, 8)
  const nestSize = Math.min(300, (coop.w - 100) / Math.max(nests, 1) - 40)
  const perches = Math.min(config.parts.perches, 6)

  // Waar komt het woord "Nachthok"? Liefst eronder of erboven, buiten de ren. Anders in het hok zelf, zo nodig kleiner.
  const tekstBreed = font * 4.6
  const strook = font * 1.8
  const midden = C.x + C.w / 2
  const onder: PlanRect = { x: midden - tekstBreed / 2, z: C.z + C.d, w: tekstBreed, d: strook }
  const boven: PlanRect = { x: midden - tekstBreed / 2, z: C.z - strook, w: tekstBreed, d: strook }
  const vrij = (r: PlanRect) => r.z >= 0 && r.z + r.d <= D && !overlapt(r, R)
  const labelFont = vrij(onder) || vrij(boven) ? font : Math.min(font, (C.w * 0.9) / 4.6)
  const labelY = vrij(onder) ? C.z + C.d + font * 1.2 : vrij(boven) ? C.z - font * 0.5 : C.z + C.d - labelFont * 0.5
  const renVrij = vrijInRen(plan, R, C)

  // Maatlijnen: elke maat aan de kant waar het onderdeel zelf ligt, zodat de maten van ren en nachthok niet botsen.
  type Kant = 'boven' | 'onder' | 'links' | 'rechts'
  const middenX = (r: PlanRect) => r.x + r.w / 2
  const middenZ = (r: PlanRect) => r.z + r.d / 2
  const overlapX = !(C.x >= R.x + R.w - 1 || C.x + C.w <= R.x + 1)
  const overlapZ = !(C.z >= R.z + R.d - 1 || C.z + C.d <= R.z + 1)
  const hokBovenaan = overlapX && middenZ(C) < middenZ(R)
  const hokRechts = middenX(C) > middenX(R)
  const renKantX: Kant = hokBovenaan ? 'onder' : 'boven'
  const hokKantX: Kant = !overlapX || hokBovenaan ? 'boven' : 'onder'
  const renKantZ: Kant = overlapZ && hokRechts ? 'links' : 'rechts'
  const hokKantZ: Kant = overlapZ ? (hokRechts ? 'rechts' : 'links') : W - (C.x + C.w) < C.x ? 'rechts' : 'links'
  const maatOnder = renKantX === 'onder' || hokKantX === 'onder'

  /** Maatlijn met streepjes aan de uiteinden en de maat ernaast, aan de buitenkant van de tekening. */
  const maat = (van: number, tot: number, kant: Kant, label: string) => {
    const staand = kant === 'links' || kant === 'rechts'
    const lijn = kant === 'boven' ? -font * 0.9 : kant === 'onder' ? D + font * 0.9 : kant === 'links' ? -font * 0.9 : W + font * 0.9
    const [x1, y1, x2, y2] = staand ? [lijn, van, lijn, tot] : [van, lijn, tot, lijn]
    const midden = (van + tot) / 2
    const tx = staand ? (kant === 'links' ? lijn - font * 0.35 : lijn + font * 1.05) : midden
    const ty = staand ? midden : kant === 'boven' ? lijn - font * 0.4 : lijn + font * 1.15
    return (
      <g className="stroke-muted" strokeWidth={u * 0.12}>
        <line x1={x1} y1={y1} x2={x2} y2={y2} />
        {staand ? (
          <>
            <line x1={x1 - tick} y1={y1} x2={x1 + tick} y2={y1} />
            <line x1={x2 - tick} y1={y2} x2={x2 + tick} y2={y2} />
          </>
        ) : (
          <>
            <line x1={x1} y1={y1 - tick} x2={x1} y2={y1 + tick} />
            <line x1={x2} y1={y2 - tick} x2={x2} y2={y2 + tick} />
          </>
        )}
        <text x={tx} y={ty} fontSize={font} textAnchor="middle" className="fill-ink stroke-none" transform={staand ? `rotate(-90 ${tx} ${ty})` : undefined}>
          {label}
        </text>
      </g>
    )
  }

  const svg = (
    <svg
      role="img"
      aria-labelledby={`${id}-titel ${id}-uitleg`}
      viewBox={`${-pad} ${-pad} ${W + pad * 2} ${D + pad * (maatOnder ? 2 : 1.5)}`}
      className={bare ? 'h-full w-full' : 'h-auto max-h-80 w-full'}
    >
      <title id={`${id}-titel`}>Schets van je hok van bovenaf</title>
      <desc id={`${id}-uitleg`}>{schetsBeschrijving(config)}</desc>
      <defs>
        <pattern id={`${id}-gaas`} width={u * 1.2} height={u * 1.2} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2={u * 1.2} className="stroke-line" strokeWidth={u * 0.15} />
        </pattern>
      </defs>

      {/* Ren */}
      <rect x={R.x} y={R.z} width={R.w} height={R.d} fill={`url(#${id}-gaas)`} className="stroke-accent" strokeWidth={u * 0.25} strokeDasharray={`${u * 0.8} ${u * 0.4}`} />
      <text x={renVrij.x + renVrij.w / 2} y={renVrij.z + renVrij.d / 2} fontSize={font} textAnchor="middle" dominantBaseline="middle" className="fill-accent-strong font-semibold">
        Ren
      </text>

      {/* Nachthok */}
      <rect x={C.x} y={C.z} width={C.w} height={C.d} className="fill-accent-soft stroke-accent-strong" strokeWidth={u * 0.3} />
      <g transform={hokTransform(plan.coop, C)}>
        {Array.from({ length: nests }, (_, i) => (
          <rect key={`n${i}`} x={60 + i * (nestSize + 40)} y={60} width={nestSize} height={nestSize} className="fill-surface stroke-accent-strong" strokeWidth={u * 0.12} />
        ))}
        {Array.from({ length: perches }, (_, i) => {
          const y = nestSize + 160 + ((coop.d - nestSize - 220) / Math.max(perches, 1)) * (i + 0.5)
          return <line key={`z${i}`} x1={80} x2={Math.min(coop.w - 80, 80 + 1000)} y1={y} y2={y} className="stroke-warn" strokeWidth={u * 0.35} strokeLinecap="round" />
        })}
        {/* Kipdeur van 40 cm, naar de ren */}
        <line x1={coop.w} x2={coop.w} y1={coop.d / 2 - 200} y2={coop.d / 2 + 200} className="stroke-surface" strokeWidth={u * 0.5} />
      </g>
      <text x={midden} y={labelY} fontSize={labelFont} textAnchor="middle" className="fill-accent-strong font-semibold">
        Nachthok
      </text>

      {maat(R.x, R.x + R.w, renKantX, formatMeters(run.w))}
      {maat(R.z, R.z + R.d, renKantZ, formatMeters(run.d))}
      {maat(C.x, C.x + C.w, hokKantX, formatMeters(C.w))}
      {maat(C.z, C.z + C.d, hokKantZ, formatMeters(C.d))}
    </svg>
  )
  if (bare) return svg

  return (
    <figure className="card space-y-3">
      {svg}
      <figcaption className="text-sm text-muted">
        {schetsBeschrijving(config)} Wit vierkant: nestkast. Oranje streep: zitstok.
      </figcaption>
    </figure>
  )
}
