import { buildBom } from './bom'
import { catalog as defaultCatalog, priceList as defaultPriceList } from './data'
import { lineCents, taxCents } from './money'
import type {
  Bom,
  Catalog,
  Configuration,
  PriceBreakdown,
  PriceLine,
  PriceList,
  PriceOptions,
  PriceProblem,
  PriceResult,
} from './types'

export function priceListLabel(priceList: PriceList): string {
  return `${priceList.id}@${priceList.version}`
}

/** Kleine, vaste hash (FNV-1a). Dezelfde invoer geeft altijd hetzelfde snapshot-nummer. */
function snapshotId(value: unknown): string {
  const text = JSON.stringify(value)
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return `snap_${(hash >>> 0).toString(16).padStart(8, '0')}`
}

function hasReason(reason: unknown): boolean {
  return typeof reason === 'string' && reason.trim().length > 0
}

/**
 * Stap 2 tot en met 9 van de prijsberekening (PRD 9.3): prijzen ophalen, toeslag, bezorging,
 * handmatige aanpassingen, btw en afronden.
 *
 * Ontbreekt er iets, dan komt er geen totaal terug. De functie noemt wat ontbreekt en verzint niets.
 */
export function priceBom(bom: Bom, priceList: PriceList = defaultPriceList, options: PriceOptions = {}): PriceResult {
  const problems: PriceProblem[] = [...bom.problems]
  const label = priceListLabel(priceList)
  const manualPrices = options.manual_prices ?? {}
  const adjustments = options.adjustments ?? []

  const lines: PriceLine[] = bom.lines.map((line) => {
    const listed = priceList.prices[line.sku]
    if (Number.isInteger(listed)) {
      return { ...line, unit_cents: listed!, line_cents: lineCents(line.qty_milli, listed!) }
    }
    const manual = manualPrices[line.sku]
    if (manual) {
      if (!Number.isInteger(manual.unit_cents) || manual.unit_cents < 0) {
        problems.push({
          kind: 'invalid_input',
          field: line.sku,
          message: `De handmatige prijs voor "${line.name}" is geen geldig bedrag in centen.`,
        })
      } else if (!hasReason(manual.reason)) {
        problems.push({
          kind: 'missing_reason',
          field: line.sku,
          message: `Bij de handmatige prijs voor "${line.name}" ontbreekt de reden.`,
        })
      } else {
        return {
          ...line,
          unit_cents: manual.unit_cents,
          line_cents: lineCents(line.qty_milli, manual.unit_cents),
          manual: { reason: manual.reason.trim() },
        }
      }
      return { ...line, unit_cents: null, line_cents: null }
    }
    problems.push({
      kind: 'missing_price',
      sku: line.sku,
      name: line.name,
      message: `Voor "${line.name}" (${line.sku}) staat geen prijs in de prijslijst. Een medewerker moet de prijs bepalen.`,
    })
    return { ...line, unit_cents: null, line_cents: null }
  })

  adjustments.forEach((adjustment, index) => {
    if (!Number.isInteger(adjustment.cents)) {
      problems.push({
        kind: 'invalid_input',
        field: `aanpassing ${index + 1}`,
        message: 'Een handmatige aanpassing moet een geheel bedrag in centen zijn.',
      })
    }
    if (!hasReason(adjustment.reason)) {
      problems.push({
        kind: 'missing_reason',
        field: `aanpassing ${index + 1}`,
        message: 'Bij een handmatige aanpassing ontbreekt de reden.',
      })
    }
  })

  if (problems.length > 0 || !bom.delivery) {
    return { ok: false, problems, price_list: label, lines }
  }

  const pricedLines = lines as PriceBreakdown['lines']
  const surcharges = bom.surcharges.map((s) => ({ ...s, cents: priceList.surcharges[s.type] }))
  const delivery = { ...bom.delivery, cents: priceList.delivery[bom.delivery.key] }

  const subtotal =
    pricedLines.reduce((sum, line) => sum + line.line_cents, 0) +
    surcharges.reduce((sum, s) => sum + s.cents, 0) +
    delivery.cents +
    adjustments.reduce((sum, a) => sum + a.cents, 0)

  if (subtotal < 0) {
    return {
      ok: false,
      price_list: label,
      lines,
      problems: [
        { kind: 'negative_total', message: 'De aanpassingen zijn groter dan de prijs. Een totaal onder nul kan niet.' },
      ],
    }
  }

  const tax = { class: priceList.tax.class, rate_pct: priceList.tax.rate_pct, cents: taxCents(subtotal, priceList.tax.rate_pct) }
  const cleanAdjustments = adjustments.map((a) => ({ label: a.label, cents: a.cents, reason: a.reason.trim() }))

  const breakdown: Omit<PriceBreakdown, 'snapshot_id'> = {
    currency: 'EUR',
    price_list: label,
    test_prices: true,
    lines: pricedLines,
    surcharges,
    delivery,
    adjustments: cleanAdjustments,
    subtotal_excl_cents: subtotal,
    tax,
    total_incl_cents: subtotal + tax.cents,
  }

  return { ok: true, breakdown: { ...breakdown, snapshot_id: snapshotId(breakdown) } }
}

/** De enige plek waar een bedrag voor een ontwerp wordt berekend. Chat, configurator en offerte gebruiken deze functie. */
export function priceConfiguration(
  config: Configuration,
  options: PriceOptions = {},
  catalog: Catalog = defaultCatalog,
  priceList: PriceList = defaultPriceList,
): PriceResult {
  return priceBom(buildBom(config, catalog), priceList, options)
}
