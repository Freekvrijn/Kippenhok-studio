import { describe, expect, it } from 'vitest'
import { catalog } from './data'
import { priceConfiguration } from './price'
import { validateConfiguration } from './rules'
import type { Configuration, Range } from './types'

/** Vaste toevalsgenerator (mulberry32). Met dezelfde start komen altijd dezelfde ontwerpen terug. */
function generator(seed: number): () => number {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function willekeurigOntwerp(random: () => number): Configuration {
  const kies = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)]!
  const maat = (range: Range) => range.min + Math.floor(random() * ((range.max - range.min) / range.step + 1)) * range.step
  const model = kies(catalog.models)
  const bezorgen = random() < 0.7
  return {
    schema_version: '1.0',
    model_id: model.id,
    animal_profile: { count: 1 + Math.floor(random() * 10), size_class: 'standard' },
    dimensions: {
      coop: { w: maat(model.coop.w), d: maat(model.coop.d), h: maat(model.coop.h) },
      run: { w: maat(model.run.w), d: maat(model.run.d) },
    },
    materials: {
      roof: kies(['standard', 'insulated'] as const),
      mesh: kies(['standard', 'heavy'] as const),
      color: kies(['naturel', 'groen', 'antraciet'] as const),
    },
    parts: { nest_boxes: Math.floor(random() * 5), perches: Math.floor(random() * 5) },
    extras: catalog.extras.filter(() => random() < 0.5),
    delivery: bezorgen
      ? { type: 'delivery', postal_area: kies(['AREA_A', 'AREA_B'] as const), mounting: random() < 0.5 }
      : { type: 'pickup', postal_area: null, mounting: false },
    meta: { source: 'seed', created_at: '2026-12-10T12:00:00Z' },
  }
}

const random = generator(20261210)
const ONTWERPEN = Array.from({ length: 300 }, () => willekeurigOntwerp(random))

describe('eigenschappen van de prijsmotor (300 willekeurige, geldige ontwerpen)', () => {
  it('geeft altijd een prijs en het totaal is nooit negatief', () => {
    for (const config of ONTWERPEN) {
      const result = priceConfiguration(config)
      expect(result.ok).toBe(true)
      if (result.ok) expect(result.breakdown.total_incl_cents).toBeGreaterThan(0)
    }
  })

  it('rekent alleen met hele centen', () => {
    for (const config of ONTWERPEN) {
      const result = priceConfiguration(config)
      if (!result.ok) continue
      const { breakdown } = result
      const bedragen = [
        ...breakdown.lines.flatMap((l) => [l.unit_cents, l.line_cents, l.qty_milli]),
        ...breakdown.surcharges.map((s) => s.cents),
        breakdown.delivery.cents,
        breakdown.subtotal_excl_cents,
        breakdown.tax.cents,
        breakdown.total_incl_cents,
      ]
      expect(bedragen.every((n) => Number.isInteger(n))).toBe(true)
    }
  })

  it('laat de som van de regels kloppen met het totaal', () => {
    for (const config of ONTWERPEN) {
      const result = priceConfiguration(config)
      if (!result.ok) continue
      const { breakdown } = result
      const som =
        breakdown.lines.reduce((s, l) => s + l.line_cents, 0) +
        breakdown.surcharges.reduce((s, x) => s + x.cents, 0) +
        breakdown.delivery.cents
      expect(breakdown.subtotal_excl_cents).toBe(som)
      expect(breakdown.total_incl_cents).toBe(som + breakdown.tax.cents)
    }
  })

  it('geeft bij dezelfde invoer altijd dezelfde uitvoer', () => {
    for (const config of ONTWERPEN) {
      expect(priceConfiguration(structuredClone(config))).toEqual(priceConfiguration(config))
      expect(validateConfiguration(structuredClone(config))).toEqual(validateConfiguration(config))
    }
  })

  it('verandert niets aan het totaal als de extra\'s in een andere volgorde staan', () => {
    for (const config of ONTWERPEN) {
      const omgekeerd = { ...config, extras: [...config.extras].reverse() }
      expect(priceConfiguration(omgekeerd)).toEqual(priceConfiguration(config))
    }
  })

  it('past het ontwerp zelf niet aan', () => {
    for (const config of ONTWERPEN.slice(0, 50)) {
      const kopie = structuredClone(config)
      priceConfiguration(config)
      validateConfiguration(config)
      expect(config).toEqual(kopie)
    }
  })
})
