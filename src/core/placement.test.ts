import { describe, expect, it } from 'vitest'
import { BASIS } from './golden/prijs.golden'
import {
  coopPlacement,
  defaultConfiguration,
  fitsIn,
  fitsInsideRun,
  footprint,
  nearestPlacement,
  placementRange,
  planLayout,
  priceConfiguration,
  validateConfiguration,
  DEFAULT_WELFARE_SET,
  type Configuration,
  type Placement,
} from '.'

// Starter: nachthok 1,2 × 0,8 m, ren 2 × 3 m.
const STARTER = defaultConfiguration('DEMO-STARTER', 4)
const met = (placement: Placement, config: Configuration = STARTER): Configuration => ({ ...config, placement })

describe('plek van het nachthok', () => {
  it('zonder plek staat het nachthok links naast de ren, achterkanten gelijk, zoals altijd', () => {
    expect(STARTER.placement).toBeUndefined()
    expect(coopPlacement(STARTER)).toEqual({ mode: 'langs', side: 'links', offset: 0 })
    expect(footprint(STARTER)).toEqual({ w: 1200 + 2000, d: 3000 })
  })

  it('de ren staat altijd in het midden', () => {
    for (const side of ['links', 'rechts', 'achter', 'voor'] as const) {
      expect(planLayout(met({ mode: 'langs', side, offset: 0 })).run).toEqual({ x: -1000, z: -1500, w: 2000, d: 3000 })
    }
  })

  it('rekent de buitenmaat uit met de plek', () => {
    expect(footprint(met({ mode: 'langs', side: 'rechts', offset: 0 }))).toEqual({ w: 3200, d: 3000 })
    // Achter de ren staat het nachthok een kwartslag gedraaid: 0,8 m langs de ren, 1,2 m naar achteren.
    expect(footprint(met({ mode: 'langs', side: 'achter', offset: 0 }))).toEqual({ w: 2000, d: 4200 })
    expect(footprint(met({ mode: 'langs', side: 'voor', offset: 1200 }))).toEqual({ w: 2000, d: 4200 })
    // In de ren is de buitenmaat de ren zelf.
    expect(footprint(met({ mode: 'binnen', side: 'links', offset: 1000 }))).toEqual({ w: 2000, d: 3000 })
  })

  it('een verschuiving langs de ren blijft binnen de ren en gaat in stappen van 10 cm', () => {
    expect(placementRange(STARTER, 'langs', 'links')).toEqual({ min: 0, max: 2200 })
    expect(coopPlacement(met({ mode: 'langs', side: 'links', offset: 9999 })).offset).toBe(2200)
    expect(coopPlacement(met({ mode: 'langs', side: 'links', offset: 1234 })).offset).toBe(1200)
    expect(coopPlacement(met({ mode: 'langs', side: 'links', offset: -50 })).offset).toBe(0)
    // Een verschoven nachthok maakt de buitenmaat niet groter, zolang het langs de ren blijft.
    expect(footprint(met({ mode: 'langs', side: 'links', offset: 2200 }))).toEqual({ w: 3200, d: 3000 })
  })

  it('is het nachthok langer dan die kant van de ren, dan ligt de ren helemaal langs het nachthok', () => {
    // Familiehok 1,2 m diep tegen een ren van 1 m diep.
    const familie = defaultConfiguration('DEMO-FAMILIE', 6)
    const klein = { ...familie, dimensions: { coop: { w: 1800, d: 1200, h: 1200 }, run: { w: 3000, d: 1000 } } }
    expect(placementRange(klein, 'langs', 'links')).toEqual({ min: -200, max: 0 })
    const plan = planLayout(met({ mode: 'langs', side: 'links', offset: -200 }, klein))
    expect(plan.coop.z).toBe(plan.run.z - 200)
    expect(plan.coop.z + plan.coop.d).toBe(plan.run.z + plan.run.d)
  })

  it('in de ren mag alleen als het past, met 60 cm voor de loopplank', () => {
    // Ren 2 m breed: 1,2 m nachthok + 0,6 m loopplank past.
    expect(fitsInsideRun(STARTER, 'links')).toBe(true)
    // Ren 1,5 m breed: past niet tegen links of rechts. Achter wel: daar telt de diepte van 3 m.
    const smal = { ...STARTER, dimensions: { ...STARTER.dimensions, run: { w: 1500, d: 3000 } } }
    expect(fitsInsideRun(smal, 'links')).toBe(false)
    expect(fitsInsideRun(smal, 'achter')).toBe(true)
    // Past het niet meer, dan staat het nachthok naast de ren, aan dezelfde kant.
    expect(coopPlacement(met({ mode: 'binnen', side: 'links', offset: 0 }, smal))).toEqual({ mode: 'langs', side: 'links', offset: 0 })
  })

  it('in de ren staat het nachthok tegen de gekozen kant, met de kipdeur naar binnen', () => {
    const plan = planLayout(met({ mode: 'binnen', side: 'rechts', offset: 500 }))
    expect(plan.coop.x + plan.coop.w).toBe(plan.run.x + plan.run.w)
    expect(plan.coop.z).toBe(plan.run.z + 500)
    expect(plan.coop.door).toBe('links')
    expect(plan.coop.mirrored).toBe(true)
  })

  it('de kipdeur wijst altijd naar de ren', () => {
    const deur = (side: Placement['side']) => planLayout(met({ mode: 'langs', side, offset: 0 })).coop.door
    expect([deur('links'), deur('rechts'), deur('achter'), deur('voor')]).toEqual(['rechts', 'links', 'voor', 'achter'])
  })

  it('slepen: het nachthok gaat naar de dichtstbijzijnde plek', () => {
    // Ver links, halverwege de diepte: links naast de ren, in het midden.
    expect(nearestPlacement(STARTER, { x: -2000, z: 0 })).toEqual({ mode: 'langs', side: 'links', offset: 1100 })
    // Achter de ren, rechts.
    expect(nearestPlacement(STARTER, { x: 800, z: -2200 })).toEqual({ mode: 'langs', side: 'achter', offset: 1200 })
    // Midden in de ren: in de ren.
    expect(nearestPlacement(STARTER, { x: -350, z: 0 }).mode).toBe('binnen')
    // Past het niet in de ren, dan nooit binnen.
    const smal = { ...STARTER, dimensions: { ...STARTER.dimensions, run: { w: 1000, d: 1000 } } }
    expect(nearestPlacement(smal, { x: 0, z: 0 }).mode).toBe('langs')
  })

  it('de plek verandert de prijs en de regels niet', () => {
    const verplaatst = met({ mode: 'binnen', side: 'achter', offset: 600 }, BASIS)
    expect(priceConfiguration(verplaatst)).toEqual(priceConfiguration(BASIS))
    expect(validateConfiguration(verplaatst, { welfareSet: DEFAULT_WELFARE_SET })).toEqual(validateConfiguration(BASIS, { welfareSet: DEFAULT_WELFARE_SET }))
  })

  it('past het in de tuin? De chat rekent met dezelfde buitenmaat', () => {
    const tuin = { w: 2100, d: 4300 }
    expect(fitsIn(footprint(STARTER), tuin)).toBe(false)
    expect(fitsIn(footprint(met({ mode: 'langs', side: 'achter', offset: 0 })), tuin)).toBe(true)
  })
})
