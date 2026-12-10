import { describe, expect, it } from 'vitest'
import { buildBom } from './bom'
import { defaultConfiguration } from './config'
import { priceList } from './data'
import { BASIS, BASIS_MET_OPTIE, BASIS_ZONDER_PRIJS } from './golden/prijs.golden'
import { formatEuro, formatQty, lineCents, taxCents } from './money'
import { priceConfiguration, priceListLabel } from './price'

const NBSP = String.fromCharCode(160)

describe('rekenen in hele centen', () => {
  it('rondt btw af op hele centen, een halve cent gaat omhoog', () => {
    expect(taxCents(0, 21)).toBe(0)
    expect(taxCents(50, 21)).toBe(11) // 10,5
    expect(taxCents(150, 21)).toBe(32) // 31,5
    expect(taxCents(249, 21)).toBe(52) // 52,29
    expect(taxCents(50272, 21)).toBe(10557) // 10557,12
  })

  it('rekent een regel met meters of vierkante meters zonder kommagetallen', () => {
    expect(lineCents(960, 3200)).toBe(3072)
    expect(lineCents(10000, 700)).toBe(7000)
    expect(lineCents(3000, 4500)).toBe(13500)
  })

  it('schrijft bedragen en aantallen altijd op dezelfde manier', () => {
    expect(formatEuro(60829)).toBe(`€${NBSP}608,29`)
    expect(formatEuro(145340)).toBe(`€${NBSP}1.453,40`)
    expect(formatEuro(-5000)).toBe(`-€${NBSP}50,00`)
    expect(formatEuro(5)).toBe(`€${NBSP}0,05`)
    expect(formatQty(960, 'm2')).toBe('0,96 m²')
    expect(formatQty(1000, 'stuk')).toBe('1 stuk')
    expect(formatQty(3000, 'stuk')).toBe('3 stuks')
  })
})

describe('stuklijst', () => {
  it('bepaalt de panelen uit de omtrek van het nachthok', () => {
    const lines = buildBom(BASIS).lines
    expect(lines.find((l) => l.sku === 'DEMO-PAN-120')?.qty_milli).toBe(3000)
    expect(lines.find((l) => l.sku === 'DEMO-PAN-60')?.qty_milli).toBe(1000)
  })

  it('bevat geen prijzen', () => {
    expect(JSON.stringify(buildBom(BASIS))).not.toMatch(/cents/)
  })

  it('rekent alleen een maatwerktoeslag bij een afwijkende maat', () => {
    expect(buildBom(BASIS).surcharges).toHaveLength(0)
    const custom = { ...BASIS, dimensions: { ...BASIS.dimensions, coop: { w: 1300, d: 800, h: 900 } } }
    expect(buildBom(custom).surcharges).toHaveLength(1)
  })
})

describe('leerdoel 1: conceptofferte op vaste prijsregels', () => {
  it('rekent de basisopstelling uit zoals de handberekening', () => {
    const result = priceConfiguration(BASIS)
    expect(result.ok && result.breakdown.total_incl_cents).toBe(60829)
  })

  it('telt bij één extra optie precies de prijs van die optie erbij', () => {
    const basis = priceConfiguration(BASIS)
    const metOptie = priceConfiguration(BASIS_MET_OPTIE)
    if (!basis.ok || !metOptie.ok) throw new Error('prijs verwacht')
    expect(metOptie.breakdown.subtotal_excl_cents - basis.breakdown.subtotal_excl_cents).toBe(priceList.prices['DEMO-AUTO'])
    expect(metOptie.breakdown.total_incl_cents).toBe(71598)
  })

  it('stopt als een prijs ontbreekt, noemt het onderdeel en geeft geen totaal', () => {
    const result = priceConfiguration(BASIS_ZONDER_PRIJS)
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.problems).toEqual([
      expect.objectContaining({ kind: 'missing_price', sku: 'DEMO-KLEUR-MAAT', name: 'Kleur op maat' }),
    ])
    expect(result.problems[0]?.message).toContain('geen prijs in de prijslijst')
    expect(result).not.toHaveProperty('breakdown')
    // De regels die wel een prijs hebben blijven zichtbaar. De regel zonder prijs heeft geen bedrag.
    const missing = result.lines.find((l) => l.sku === 'DEMO-KLEUR-MAAT')
    expect(missing?.unit_cents).toBeNull()
    expect(missing?.line_cents).toBeNull()
    expect(result.lines.filter((l) => l.line_cents !== null)).toHaveLength(8)
  })
})

describe('handmatige aanpassing door een medewerker (R6)', () => {
  it('weigert een aanpassing zonder reden', () => {
    const result = priceConfiguration(BASIS, { adjustments: [{ label: 'Korting', cents: -1000, reason: '  ' }] })
    expect(result.ok).toBe(false)
    expect(!result.ok && result.problems[0]?.kind).toBe('missing_reason')
  })

  it('weigert een handmatige prijs zonder reden', () => {
    const result = priceConfiguration(BASIS_ZONDER_PRIJS, {
      manual_prices: { 'DEMO-KLEUR-MAAT': { unit_cents: 6000, reason: '' } },
    })
    expect(result.ok).toBe(false)
    expect(!result.ok && result.problems[0]?.kind).toBe('missing_reason')
  })

  it('toont een aanpassing met reden als aparte regel en niet in een stukprijs', () => {
    const zonder = priceConfiguration(BASIS)
    const met = priceConfiguration(BASIS, { adjustments: [{ label: 'Korting', cents: -5000, reason: 'Kras (demo)' }] })
    if (!zonder.ok || !met.ok) throw new Error('prijs verwacht')
    expect(met.breakdown.lines).toEqual(zonder.breakdown.lines)
    expect(met.breakdown.adjustments).toEqual([{ label: 'Korting', cents: -5000, reason: 'Kras (demo)' }])
  })

  it('markeert een handmatige prijs met de reden', () => {
    const result = priceConfiguration(BASIS_ZONDER_PRIJS, {
      manual_prices: { 'DEMO-KLEUR-MAAT': { unit_cents: 6000, reason: 'Nagevraagd (demo)' } },
    })
    if (!result.ok) throw new Error('prijs verwacht')
    expect(result.breakdown.lines.find((l) => l.sku === 'DEMO-KLEUR-MAAT')?.manual).toEqual({ reason: 'Nagevraagd (demo)' })
  })

  it('laat een handmatige prijs de prijslijst niet overschrijven', () => {
    const result = priceConfiguration(BASIS, { manual_prices: { 'DEMO-DAK-STD': { unit_cents: 1, reason: 'Poging' } } })
    expect(result.ok && result.breakdown.total_incl_cents).toBe(60829)
  })

  it('weigert een totaal onder nul', () => {
    const result = priceConfiguration(BASIS, { adjustments: [{ label: 'Korting', cents: -9999999, reason: 'Te veel' }] })
    expect(result.ok).toBe(false)
    expect(!result.ok && result.problems[0]?.kind).toBe('negative_total')
  })
})

describe('snapshot en herkomst', () => {
  it('noemt de prijslijst met versie en markeert testprijzen', () => {
    const result = priceConfiguration(BASIS)
    if (!result.ok) throw new Error('prijs verwacht')
    expect(result.breakdown.price_list).toBe(priceListLabel(priceList))
    expect(result.breakdown.price_list).toBe('demo_testprijzen_2026_12@1')
    expect(result.breakdown.test_prices).toBe(true)
  })

  it('geeft hetzelfde snapshot-nummer bij dezelfde invoer en een ander bij een andere prijs', () => {
    const a = priceConfiguration(BASIS)
    const b = priceConfiguration(structuredClone(BASIS))
    const c = priceConfiguration(BASIS_MET_OPTIE)
    if (!a.ok || !b.ok || !c.ok) throw new Error('prijs verwacht')
    expect(a.breakdown.snapshot_id).toBe(b.breakdown.snapshot_id)
    expect(a.breakdown.snapshot_id).not.toBe(c.breakdown.snapshot_id)
  })

  it('meldt een onbekend model in plaats van te gokken', () => {
    const result = priceConfiguration({ ...defaultConfiguration('DEMO-STARTER', 2), model_id: 'BESTAAT-NIET' })
    expect(result.ok).toBe(false)
    expect(!result.ok && result.problems[0]?.kind).toBe('invalid_input')
  })
})
