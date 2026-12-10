import { useId } from 'react'
import { formatMeters, type Configuration } from '../core'
import { countLabel, sizeText } from './labels'

/** Tekstuele beschrijving van de schets. Ook bruikbaar zonder plaatje (B9). */
export function schetsBeschrijving(config: Configuration): string {
  const { coop, run } = config.dimensions
  const w = coop.w + run.w
  const d = Math.max(coop.d, run.d)
  return (
    `Plattegrond op schaal. Nachthok ${sizeText(coop.w, coop.d)}, hoogte ${formatMeters(coop.h)}. ` +
    `Ren ${sizeText(run.w, run.d)}. Samen ${sizeText(w, d)}. ` +
    `${countLabel(config.parts.nest_boxes, 'nestkast', 'nestkasten')} en ${countLabel(config.parts.perches, 'zitstok', 'zitstokken')}.`
  )
}

/**
 * 2D-plattegrond van nachthok en ren, op schaal en met maten.
 * De tekening rekent in millimeters. Nachthok links, ren rechts, zoals in de buitenmaat van de kern (footprint).
 */
export function Schets2D({ config, bare = false }: { config: Configuration; bare?: boolean }) {
  // useId kan tekens bevatten die in url(#...) niet werken. Daarom alleen letters, cijfers, - en _.
  const id = `schets${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const { coop, run } = config.dimensions
  const W = coop.w + run.w
  const D = Math.max(coop.d, run.d)
  const u = Math.max(W, D) / 40
  const font = u * 2.4
  const pad = font * 2.1
  const tick = u * 0.7
  // Staat er onder het nachthok genoeg ruimte, dan komt het woord "Nachthok" daar. Anders in het hok zelf.
  const labelOnder = run.d - coop.d >= font * 1.8

  const nests = Math.min(config.parts.nest_boxes, 8)
  const nestSize = Math.min(300, (coop.w - 100) / Math.max(nests, 1) - 40)
  const perches = Math.min(config.parts.perches, 6)

  /** Maatlijn met streepjes aan de uiteinden en de maat in het midden. Bij een staande lijn staat de maat links of rechts ervan. */
  const maat = (x1: number, y1: number, x2: number, y2: number, label: string, vertical?: 'links' | 'rechts') => {
    const mx = (x1 + x2) / 2
    const my = (y1 + y2) / 2
    const tx = vertical === 'links' ? mx - font * 0.35 : vertical === 'rechts' ? mx + font * 1.05 : mx
    const ty = vertical ? my : my - font * 0.4
    return (
      <g className="stroke-muted" strokeWidth={u * 0.12}>
        <line x1={x1} y1={y1} x2={x2} y2={y2} />
        {vertical ? (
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
        <text
          x={tx}
          y={ty}
          fontSize={font}
          textAnchor="middle"
          className="fill-ink stroke-none"
          transform={vertical ? `rotate(-90 ${tx} ${ty})` : undefined}
        >
          {label}
        </text>
      </g>
    )
  }

  const svg = (
      <svg
        role="img"
        aria-labelledby={`${id}-titel ${id}-uitleg`}
        viewBox={`${-pad} ${-pad} ${W + pad * 2} ${D + pad * 1.5}`}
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
        <rect x={coop.w} y={0} width={run.w} height={run.d} fill={`url(#${id}-gaas)`} className="stroke-accent" strokeWidth={u * 0.25} strokeDasharray={`${u * 0.8} ${u * 0.4}`} />
        <text x={coop.w + run.w / 2} y={run.d / 2} fontSize={font} textAnchor="middle" dominantBaseline="middle" className="fill-accent-strong font-semibold">
          Ren
        </text>

        {/* Nachthok */}
        <rect x={0} y={0} width={coop.w} height={coop.d} className="fill-accent-soft stroke-accent-strong" strokeWidth={u * 0.3} />
        {Array.from({ length: nests }, (_, i) => (
          <rect key={`n${i}`} x={60 + i * (nestSize + 40)} y={60} width={nestSize} height={nestSize} className="fill-surface stroke-accent-strong" strokeWidth={u * 0.12} />
        ))}
        {Array.from({ length: perches }, (_, i) => {
          const y = nestSize + 160 + ((coop.d - nestSize - 220) / Math.max(perches, 1)) * (i + 0.5)
          return <line key={`z${i}`} x1={80} x2={Math.min(coop.w - 80, 80 + 1000)} y1={y} y2={y} className="stroke-warn" strokeWidth={u * 0.35} strokeLinecap="round" />
        })}
        {/* Kipdeur van 40 cm tussen nachthok en ren */}
        <line x1={coop.w} x2={coop.w} y1={coop.d / 2 - 200} y2={coop.d / 2 + 200} className="stroke-surface" strokeWidth={u * 0.5} />
        <text
          x={coop.w / 2}
          y={labelOnder ? coop.d + font * 1.2 : coop.d - font * 0.5}
          fontSize={font}
          textAnchor="middle"
          className="fill-accent-strong font-semibold"
        >
          Nachthok
        </text>

        {maat(0, -font * 0.9, coop.w, -font * 0.9, formatMeters(coop.w))}
        {maat(coop.w, -font * 0.9, W, -font * 0.9, formatMeters(run.w))}
        {maat(-font * 0.9, 0, -font * 0.9, coop.d, formatMeters(coop.d), 'links')}
        {maat(W + font * 0.9, 0, W + font * 0.9, run.d, formatMeters(run.d), 'rechts')}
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
