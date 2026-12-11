import type { Configuration, Placement, PlacementSide } from './types'

/**
 * Plek van het nachthok ten opzichte van de ren. Puur rekenwerk in mm, van bovenaf gezien.
 * x loopt naar rechts, z naar voren (in de plattegrond naar beneden). De ren staat altijd in het midden, op (0, 0).
 *
 * Het nachthok draait mee, zodat de kipdeur altijd naar de ren wijst:
 * - links en rechts: de lange kant van het nachthok loopt van links naar rechts, de werkdeur zit aan de voorkant.
 *   Rechts is het nachthok gespiegeld (kipdeur in de linkerwand).
 * - achter en voor: het nachthok staat een kwartslag gedraaid, de werkdeur zit aan de linkerkant.
 *
 * De prijsmotor en de regelmotor kijken niet naar de plek. Lees de plek altijd via `coopPlacement`,
 * want die houdt rekening met maten die later zijn veranderd.
 */

export const PLACEMENT_SIDES: PlacementSide[] = ['links', 'rechts', 'achter', 'voor']

/** Zonder plek in het ontwerp: links naast de ren, achterkanten gelijk. Zo stond het altijd. */
export const DEFAULT_PLACEMENT: Placement = { mode: 'langs', side: 'links', offset: 0 }

/** De plek gaat in stappen van 10 cm, net als de maten van het nachthok. Zo zijn beide uiteinden altijd te kiezen. */
export const PLACEMENT_STEP = 100

/**
 * ASSUMPTION (A18): in de ren moet voor de kipdeur nog 60 cm vrij zijn, voor de loopplank.
 * Dat is de lengte van de loopplank in de 3D-studio (A17).
 */
export const RUN_CLEARANCE = 600

export interface PlanRect {
  x: number
  z: number
  w: number
  d: number
}

export interface PlanLayout {
  placement: Placement
  run: PlanRect
  coop: PlanRect & {
    /** Een kwartslag gedraaid: de breedte van het nachthok loopt dan van achter naar voor. */
    turned: boolean
    /** Gespiegeld: de kipdeur zit in de linkerwand in plaats van de rechterwand. */
    mirrored: boolean
    /** Aan welke kant van het nachthok (van bovenaf) de kipdeur zit. */
    door: PlacementSide
  }
  /** Rechthoek om alles heen. Dit is de buitenmaat. */
  bounds: PlanRect
}

/** De kipdeur wijst naar de ren: staat het nachthok links, dan zit de deur aan de rechterkant. */
const DOOR: Record<PlacementSide, PlacementSide> = { links: 'rechts', rechts: 'links', achter: 'voor', voor: 'achter' }

const isSideways = (side: PlacementSide) => side === 'links' || side === 'rechts'

/** Lengte van de kant van de ren waar het nachthok tegen of in staat. */
function sideLength(config: Configuration, side: PlacementSide): number {
  return isSideways(side) ? config.dimensions.run.d : config.dimensions.run.w
}

/** Kan het nachthok in de ren staan, tegen deze kant? Er moet ook ruimte zijn voor de loopplank. */
export function fitsInsideRun(config: Configuration, side: PlacementSide): boolean {
  const { coop, run } = config.dimensions
  const across = isSideways(side) ? run.w : run.d
  return coop.d <= sideLength(config, side) && coop.w + RUN_CLEARANCE <= across
}

/**
 * Welke verschuiving mag langs deze kant? 0 betekent: achterkanten gelijk (links en rechts) of linkerkanten gelijk (achter en voor).
 * Naast de ren ligt de kortste van de twee helemaal langs de langste, zodat de kipdeur altijd in de ren uitkomt.
 */
export function placementRange(config: Configuration, mode: Placement['mode'], side: PlacementSide): { min: number; max: number } {
  const room = sideLength(config, side) - config.dimensions.coop.d
  if (mode === 'binnen') return { min: 0, max: Math.max(0, room) }
  return { min: Math.min(0, room), max: Math.max(0, room) }
}

function snapOffset(offset: number, range: { min: number; max: number }): number {
  const snapped = Math.round(offset / PLACEMENT_STEP) * PLACEMENT_STEP
  return Math.min(range.max, Math.max(range.min, snapped))
}

/**
 * De plek die echt geldt. Past het nachthok niet meer in de ren, dan staat het naast de ren, aan dezelfde kant.
 * Een verschuiving buiten de grenzen gaat terug naar de dichtstbijzijnde toegestane waarde.
 */
export function coopPlacement(config: Configuration): Placement {
  const raw = config.placement ?? DEFAULT_PLACEMENT
  const side = PLACEMENT_SIDES.includes(raw.side) ? raw.side : DEFAULT_PLACEMENT.side
  const mode = raw.mode === 'binnen' && fitsInsideRun(config, side) ? 'binnen' : 'langs'
  const offset = Number.isFinite(raw.offset) ? raw.offset : 0
  return { mode, side, offset: snapOffset(offset, placementRange(config, mode, side)) }
}

/** Waar staan ren en nachthok, van bovenaf? Gebruikt door de plattegrond, de buitenmaat en de 3D-studio. */
export function planLayout(config: Configuration, placement: Placement = coopPlacement(config)): PlanLayout {
  const { coop, run } = config.dimensions
  const runRect: PlanRect = { x: -run.w / 2, z: -run.d / 2, w: run.w, d: run.d }
  const { mode, side, offset } = placement
  const turned = !isSideways(side)
  // Van bovenaf: langs de kant van de ren meet het nachthok zijn diepte, haaks daarop zijn breedte.
  const w = turned ? coop.d : coop.w
  const d = turned ? coop.w : coop.d
  const inside = mode === 'binnen'
  let x: number
  let z: number
  switch (side) {
    case 'links':
      x = inside ? runRect.x : runRect.x - w
      z = runRect.z + offset
      break
    case 'rechts':
      x = inside ? runRect.x + run.w - w : runRect.x + run.w
      z = runRect.z + offset
      break
    case 'achter':
      x = runRect.x + offset
      z = inside ? runRect.z : runRect.z - d
      break
    case 'voor':
      x = runRect.x + offset
      z = inside ? runRect.z + run.d - d : runRect.z + run.d
      break
  }
  const door = DOOR[side]
  const coopRect = { x, z, w, d, turned, mirrored: side === 'rechts' || side === 'voor', door }
  const minX = Math.min(runRect.x, x)
  const minZ = Math.min(runRect.z, z)
  const maxX = Math.max(runRect.x + run.w, x + w)
  const maxZ = Math.max(runRect.z + run.d, z + d)
  return { placement, run: runRect, coop: coopRect, bounds: { x: minX, z: minZ, w: maxX - minX, d: maxZ - minZ } }
}

/**
 * De dichtstbijzijnde toegestane plek bij een punt (het midden van het nachthok, in mm). Voor slepen in de 3D-studio:
 * het nachthok glijdt langs de rand van de ren, gaat om de hoek en kan de ren in als het past.
 */
export function nearestPlacement(config: Configuration, point: { x: number; z: number }): Placement {
  const { run, coop } = config.dimensions
  let best: { placement: Placement; distance: number } | null = null
  for (const mode of ['langs', 'binnen'] as const) {
    for (const side of PLACEMENT_SIDES) {
      if (mode === 'binnen' && !fitsInsideRun(config, side)) continue
      // Gewenste verschuiving: het midden van het nachthok onder het punt.
      const along = isSideways(side) ? point.z + run.d / 2 : point.x + run.w / 2
      const placement: Placement = { mode, side, offset: snapOffset(along - coop.d / 2, placementRange(config, mode, side)) }
      const rect = planLayout(config, placement).coop
      const distance = Math.hypot(point.x - (rect.x + rect.w / 2), point.z - (rect.z + rect.d / 2))
      if (!best || distance < best.distance - 1e-6) best = { placement, distance }
    }
  }
  return best!.placement
}

export function samePlacement(a: Placement, b: Placement): boolean {
  return a.mode === b.mode && a.side === b.side && a.offset === b.offset
}
