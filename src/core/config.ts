import { catalog as defaultCatalog } from './data'
import { planLayout } from './placement'
import type { Catalog, Configuration, Model } from './types'

export function findModel(modelId: string, catalog: Catalog = defaultCatalog): Model | undefined {
  return catalog.models.find((m) => m.id === modelId)
}

/** Standaardopstelling van een model: standaardmaten, één nestkast, één zitstok, geen extra's. */
export function defaultConfiguration(
  modelId: string,
  count: number | null,
  catalog: Catalog = defaultCatalog,
  createdAt = '2026-12-10T12:00:00Z',
): Configuration {
  const model = findModel(modelId, catalog)
  if (!model) throw new Error(`Onbekend model: ${modelId}`)
  return {
    schema_version: '1.0',
    model_id: model.id,
    animal_profile: { count, size_class: 'standard' },
    dimensions: {
      coop: { w: model.coop.w.standard, d: model.coop.d.standard, h: model.coop.h.standard },
      run: { w: model.run.w.standard, d: model.run.d.standard },
    },
    materials: { roof: 'standard', mesh: 'standard', color: 'naturel' },
    parts: {
      nest_boxes: count ? Math.ceil(count / 3) : 1,
      perches: count ? Math.ceil((count * 25) / 100) : 1,
    },
    extras: [],
    delivery: { type: 'delivery', postal_area: 'AREA_A', mounting: false },
    meta: { source: 'configurator', created_at: createdAt },
  }
}

/** Is het aantal kippen bruikbaar? Dus een geheel getal van 1 of meer. */
export function hasValidCount(config: Configuration): config is Configuration & {
  animal_profile: { count: number }
} {
  const { count } = config.animal_profile
  return typeof count === 'number' && Number.isInteger(count) && count >= 1
}

/** Wijkt het nachthok af van de standaardmaat van het model? */
export function isCustomSize(config: Configuration, model: Model): boolean {
  const { w, d, h } = config.dimensions.coop
  return w !== model.coop.w.standard || d !== model.coop.d.standard || h !== model.coop.h.standard
}

/** Buitenmaat van het hele ontwerp in mm, met het nachthok op zijn plek. Staat het in de ren, dan is het de maat van de ren. */
export function footprint(config: Configuration): { w: number; d: number } {
  const { bounds } = planLayout(config)
  return { w: bounds.w, d: bounds.d }
}

/** Past een buitenmaat in een ruimte? Gedraaid mag ook. */
export function fitsIn(size: { w: number; d: number }, space: { w: number; d: number }): boolean {
  return (size.w <= space.w && size.d <= space.d) || (size.w <= space.d && size.d <= space.w)
}
