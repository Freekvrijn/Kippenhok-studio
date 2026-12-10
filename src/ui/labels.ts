import { catalog, findModel, formatMeters, formatNumber, isCustomSize, type Configuration, type RuleSet } from '../core'

/** Vaste schrijfwijzen voor een ontwerp. Zo staat het in de configurator, de aanvraag en de offerte hetzelfde. */

export const ROOF_LABELS: Record<Configuration['materials']['roof'], string> = {
  standard: 'Dak standaard (hout)',
  insulated: 'Dak met isolatie',
}

export const MESH_LABELS: Record<Configuration['materials']['mesh'], string> = {
  standard: 'Gaas standaard',
  heavy: 'Gaas zwaar (extra veilig)',
}

export const RULE_LABELS: Record<string, string> = {
  ren_oppervlak_min: 'Ruimte in de ren',
  ren_oppervlak_liever: 'Ruimte in de ren (liever meer)',
  nachthok_oppervlak_min: 'Ruimte in het nachthok',
  nestkasten_min: 'Aantal nestkasten',
  zitstok_min: 'Lengte van de zitstokken',
  model_capaciteit: 'Aantal kippen per model',
}

export function sizeText(w: number, d: number): string {
  return `${formatNumber(w / 1000)} × ${formatNumber(d / 1000)} m`
}

export function countText(count: number | null): string {
  if (count === null) return 'nog niet opgegeven'
  return `${count} ${count === 1 ? 'kip' : 'kippen'}`
}

export function colorName(id: string): string {
  return catalog.colors.find((c) => c.id === id)?.name ?? id
}

export function componentName(sku: string): string {
  return catalog.components.find((c) => c.sku === sku)?.name ?? sku
}

export function deliveryText(config: Configuration): string {
  const { type, postal_area } = config.delivery
  if (type === 'pickup') return 'Zelf ophalen'
  if (postal_area === 'AREA_A') return 'Bezorgen in regio A'
  if (postal_area === 'AREA_B') return 'Bezorgen in regio B'
  return 'Bezorgen, regio nog niet gekozen'
}

export function countLabel(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`
}

/** Het ontwerp als lijst met vaste labels. */
export function designRows(config: Configuration): { label: string; value: string }[] {
  const model = findModel(config.model_id)
  const { coop, run } = config.dimensions
  const custom = model ? isCustomSize(config, model) : false
  return [
    { label: 'Model', value: model?.name ?? config.model_id },
    { label: 'Aantal kippen', value: countText(config.animal_profile.count) },
    {
      label: 'Nachthok',
      value: `${sizeText(coop.w, coop.d)}, hoogte ${formatMeters(coop.h)}${custom ? ' (maatwerk)' : ''}`,
    },
    { label: 'Ren', value: sizeText(run.w, run.d) },
    { label: 'Dak', value: ROOF_LABELS[config.materials.roof] },
    { label: 'Gaas', value: MESH_LABELS[config.materials.mesh] },
    { label: 'Kleur', value: colorName(config.materials.color) },
    { label: 'Nestkasten', value: String(config.parts.nest_boxes) },
    { label: 'Zitstokken van 100 cm', value: String(config.parts.perches) },
    { label: "Extra's", value: config.extras.length > 0 ? config.extras.map(componentName).join(', ') : 'geen' },
    { label: 'Bezorging', value: deliveryText(config) },
    { label: 'Montage', value: config.delivery.mounting ? 'ja' : 'nee' },
  ]
}

export function welfareSetName(sets: RuleSet[], id: string): string {
  return sets.find((s) => s.id === id)?.name ?? id
}
