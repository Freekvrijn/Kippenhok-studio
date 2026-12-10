import { describe, expect, it } from 'vitest'
import { priceBom, priceConfiguration } from '../price'
import { GOLDEN_CASES } from './prijs.golden'

describe('golden cases voor de prijs', () => {
  it('heeft minimaal 15 cases', () => {
    expect(GOLDEN_CASES.length).toBeGreaterThanOrEqual(15)
  })

  it.each(GOLDEN_CASES)('$id $titel', ({ invoer, verwacht }) => {
    const result = 'bom' in invoer ? priceBom(invoer.bom) : priceConfiguration(invoer.config, invoer.options)

    if (!verwacht.ok) {
      expect(result.ok).toBe(false)
      if (result.ok) return
      // Geen totaal: het systeem stopt en verzint niets.
      expect(result).not.toHaveProperty('breakdown')
      expect(JSON.stringify(result)).not.toContain('total_incl_cents')
      const problem = result.problems.find((p) => p.kind === verwacht.probleem)
      expect(problem).toBeDefined()
      expect(problem && ('sku' in problem ? problem.sku : 'field' in problem ? problem.field : '')).toBe(verwacht.veld)
      return
    }

    expect(result.ok).toBe(true)
    if (!result.ok) return
    const { breakdown } = result
    if (verwacht.regels) expect(breakdown.lines.map((line) => line.line_cents)).toEqual(verwacht.regels)
    expect(breakdown.subtotal_excl_cents).toBe(verwacht.subtotaal_excl)
    expect(breakdown.tax.cents).toBe(verwacht.btw)
    expect(breakdown.total_incl_cents).toBe(verwacht.totaal_incl)
  })
})
