import { findModel, isCustomSize } from './config'
import { catalog as defaultCatalog } from './data'
import { formatMeters, formatNumber } from './money'
import type { Bom, BomLine, Catalog, Configuration, PriceProblem } from './types'

const DELIVERY_LABELS = {
  AREA_A: 'Bezorging regio A',
  AREA_B: 'Bezorging regio B',
  pickup: 'Ophalen',
} as const

function isPositiveInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0
}

/**
 * Stap 1 van de prijsberekening (PRD 9.3): de stuklijst bepalen uit de configuratie.
 * Hier staan nog geen prijzen in. Parametrische onderdelen krijgen hun aantal uit een bouwregel.
 */
export function buildBom(config: Configuration, catalog: Catalog = defaultCatalog): Bom {
  const problems: PriceProblem[] = []
  const lines: BomLine[] = []
  const surcharges: Bom['surcharges'] = []

  const model = findModel(config.model_id, catalog)
  if (!model) {
    problems.push({
      kind: 'invalid_input',
      field: 'model_id',
      message: `Het model "${config.model_id}" staat niet in de catalogus.`,
    })
    return { lines, surcharges, delivery: null, problems }
  }

  const add = (sku: string, qtyMilli: number, explain: string) => {
    const component = catalog.components.find((c) => c.sku === sku)
    if (!component) {
      problems.push({ kind: 'invalid_input', field: sku, message: `Het onderdeel "${sku}" staat niet in de catalogus.` })
      return
    }
    lines.push({ sku, name: component.name, unit: component.unit, qty_milli: qtyMilli, explain })
  }

  const { coop, run } = config.dimensions
  const dims = { 'breedte nachthok': coop.w, 'diepte nachthok': coop.d, 'hoogte nachthok': coop.h, 'breedte ren': run.w, 'diepte ren': run.d }
  for (const [field, value] of Object.entries(dims)) {
    if (!isPositiveInt(value)) {
      problems.push({ kind: 'invalid_input', field, message: `De ${field} is geen geldige maat.` })
    }
  }
  if (problems.length > 0) return { lines, surcharges, delivery: null, problems }

  // Wandpanelen: de omtrek van het nachthok, eerst met panelen van 120 cm, de rest met panelen van 60 cm.
  const perimeter = 2 * (coop.w + coop.d)
  const panels120 = Math.floor(perimeter / 1200)
  const panels60 = Math.ceil((perimeter - panels120 * 1200) / 600)
  const omtrek = `Omtrek nachthok ${formatMeters(perimeter)}`
  if (panels120 > 0) add('DEMO-PAN-120', panels120 * 1000, `${omtrek}: ${panels120} × 120 cm`)
  if (panels60 > 0) add('DEMO-PAN-60', panels60 * 1000, `${omtrek}: de rest met ${panels60} × 60 cm`)

  // Vloer: oppervlak van het nachthok. mm × mm / 1000 geeft duizendsten van een m².
  add('DEMO-VLO-STD', (coop.w * coop.d) / 1000, `Vloer ${formatMeters(coop.w)} × ${formatMeters(coop.d)}`)

  add(config.materials.roof === 'insulated' ? 'DEMO-DAK-ISO' : 'DEMO-DAK-STD', 1000, 'Eén dak per hok')
  add('DEMO-DEUR-40', 1000, 'Eén kipdeur per hok')

  for (const [field, sku, value] of [
    ['nestkasten', 'DEMO-NEST-3', config.parts.nest_boxes],
    ['zitstokken', 'DEMO-ZIT-100', config.parts.perches],
  ] as const) {
    if (!Number.isInteger(value) || value < 0) {
      problems.push({ kind: 'invalid_input', field, message: `Het aantal ${field} is geen geldig aantal.` })
    } else if (value > 0) {
      add(sku, value * 1000, 'Aantal gekozen in het ontwerp')
    }
  }

  // Gaas: de omtrek van de ren in strekkende meters. mm is hier gelijk aan duizendsten van een meter.
  const runPerimeter = 2 * (run.w + run.d)
  add(
    config.materials.mesh === 'heavy' ? 'DEMO-GAAS-ZW' : 'DEMO-GAAS-ST',
    runPerimeter,
    `Omtrek ren ${formatNumber(run.w / 1000)} × ${formatNumber(run.d / 1000)} m`,
  )

  const color = catalog.colors.find((c) => c.id === config.materials.color)
  if (!color) {
    problems.push({
      kind: 'invalid_input',
      field: 'kleur',
      message: `De kleur "${config.materials.color}" staat niet in de catalogus.`,
    })
  } else if (color.sku) {
    add(color.sku, 1000, 'Afwerking gekozen in het ontwerp')
  }

  // Extra's in de volgorde van de catalogus, zodat de volgorde van kiezen niets uitmaakt.
  for (const sku of config.extras) {
    if (!catalog.extras.includes(sku)) {
      problems.push({ kind: 'invalid_input', field: sku, message: `De extra "${sku}" staat niet in de catalogus.` })
    }
  }
  for (const sku of catalog.extras) {
    if (config.extras.includes(sku)) add(sku, 1000, 'Extra gekozen in het ontwerp')
  }

  if (config.delivery.mounting) add('DEMO-MONT', 1000, 'Montage gekozen in het ontwerp')

  if (isCustomSize(config, model)) {
    surcharges.push({
      type: 'custom_size',
      label: 'Maatwerktoeslag',
      explain: `Het nachthok wijkt af van de standaardmaat van het ${model.name}`,
    })
  }

  let delivery: Bom['delivery'] = null
  if (config.delivery.type === 'pickup') {
    delivery = { key: 'pickup', label: DELIVERY_LABELS.pickup }
  } else if (config.delivery.postal_area) {
    delivery = { key: config.delivery.postal_area, label: DELIVERY_LABELS[config.delivery.postal_area] }
  } else {
    problems.push({
      kind: 'missing_input',
      field: 'bezorgregio',
      message: 'De bezorgregio ontbreekt. Zonder regio zijn de bezorgkosten niet te bepalen.',
    })
  }

  return { lines, surcharges, delivery, problems }
}
