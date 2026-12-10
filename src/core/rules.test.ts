import { describe, expect, it } from 'vitest'
import { defaultConfiguration } from './config'
import { ruleSets } from './data'
import { BASIS } from './golden/prijs.golden'
import { applyFix, validateConfiguration } from './rules'
import type { Configuration } from './types'

function starter(kippen: number | null, patch: (c: Configuration) => void = () => {}): Configuration {
  const config = defaultConfiguration('DEMO-STARTER', kippen)
  patch(config)
  return config
}

const find = (config: Configuration, ruleId: string, welfareSet?: string) =>
  validateConfiguration(config, { welfareSet }).results.find((r) => r.rule_id === ruleId)

describe('regelmotor: dierenwelzijn', () => {
  it('keurt de basisopstelling voor 2 kippen goed, met alleen een tip', () => {
    const result = validateConfiguration(BASIS)
    expect(result.valid).toBe(true)
    expect(result.blocking).toBe(0)
    expect(result.warnings).toBe(0)
    expect(result.results.map((r) => r.rule_id)).toEqual(['gaas_zwaar_tip'])
    expect(result.capacity).toEqual({ hens_night: 2, hens_run: 2, perches_cm: 100, nest_boxes: 1 })
  })

  it('blokkeert een ren die te klein is en noemt de getallen uit de regel (voorbeeld F2 uit de PRD)', () => {
    const config = defaultConfiguration('DEMO-FAMILIE', 10)
    config.dimensions.run = { w: 2000, d: 2000 }
    const ren = find(config, 'ren_oppervlak_min')
    expect(ren?.severity).toBe('blocking')
    expect(ren?.message).toBe('Voor 10 kippen is volgens deze richtlijn een ren van minimaal 30 m² nodig. Jouw ren is 4 m².')
    expect(ren?.fix_suggestions).toContainEqual({ action: 'set_animals', to: 1, label: 'Kies voor maximaal 1 kippen' })
    expect(validateConfiguration(config).valid).toBe(false)
  })

  it('stelt een grotere ren voor en dat voorstel lost de melding op', () => {
    const config = starter(4)
    const ren = find(config, 'ren_oppervlak_min')
    const fix = ren?.fix_suggestions[0]
    expect(fix).toEqual({ action: 'set_run_size', w: 2000, d: 6000, label: 'Maak de ren 300 cm dieper' })
    expect(find(applyFix(config, fix!), 'ren_oppervlak_min')).toBeUndefined()
  })

  it('stelt een groter nachthok voor binnen de grenzen van het model', () => {
    const config = starter(4)
    const hok = find(config, 'nachthok_oppervlak_min')
    expect(hok?.message).toContain('minimaal 1,33 m²')
    expect(hok?.message).toContain('Jouw nachthok is 0,96 m²')
    const fix = hok?.fix_suggestions[0]
    expect(fix).toEqual({ action: 'set_coop_size', w: 1500, d: 900, label: 'Maak het nachthok 1,5 × 0,9 m' })
    expect(find(applyFix(config, fix!), 'nachthok_oppervlak_min')).toBeUndefined()
  })

  it('stelt een ander model voor als het nachthok in dit model niet groot genoeg kan', () => {
    const config = starter(6)
    const fixes = find(config, 'nachthok_oppervlak_min')?.fix_suggestions ?? []
    expect(fixes).toContainEqual({ action: 'switch_model', model_id: 'DEMO-FAMILIE', label: 'Kies het Familiehok' })
  })

  it('gebruikt één welzijnsregelset tegelijk en zegt welke', () => {
    const config = starter(3)
    const zorgboeren = validateConfiguration(config, { welfareSet: 'welzijn_zorgboeren_v1' })
    const vlaanderen = validateConfiguration(config, { welfareSet: 'welzijn_vlaanderen_v1' })
    // Ren van 6 m²: te klein bij 3 m² per kip (9 nodig), groot genoeg bij 2 m² per kip (6 nodig).
    expect(zorgboeren.results.some((r) => r.rule_id === 'ren_oppervlak_min')).toBe(true)
    expect(vlaanderen.results.some((r) => r.rule_id === 'ren_oppervlak_min')).toBe(false)
    expect(vlaanderen.results.find((r) => r.rule_id === 'ren_oppervlak_liever')?.severity).toBe('tip')
    expect(zorgboeren.rule_set_versions.welzijn).toBe('welzijn_zorgboeren_v1@1')
    expect(vlaanderen.rule_set_versions.welzijn).toBe('welzijn_vlaanderen_v1@1')
  })

  it('toont bij elke melding de bron en of die is nagelezen', () => {
    const ren = find(starter(4), 'ren_oppervlak_min')
    expect(ren?.source).toContain('zorgboeren.nl')
    expect(ren?.source_checked).toBe(true)
    for (const set of ruleSets) {
      expect(set.source.length).toBeGreaterThan(0)
      expect(set.source_note.length).toBeGreaterThan(0)
    }
  })
})

describe('leerdoel 2: het aantal kippen ontbreekt', () => {
  it('blokkeert, zegt wat ontbreekt en welke regels daardoor niet gecontroleerd zijn', () => {
    const result = validateConfiguration(starter(null))
    expect(result.valid).toBe(false)
    expect(result.results[0]).toMatchObject({
      rule_id: 'aantal_kippen_ontbreekt',
      severity: 'blocking',
      message: 'Het aantal kippen ontbreekt. Daardoor is niet gecontroleerd of het hok groot genoeg is.',
    })
    expect(result.unchecked.map((u) => u.rule_id)).toEqual([
      'ren_oppervlak_min',
      'nachthok_oppervlak_min',
      'nestkasten_min',
      'zitstok_min',
      'model_capaciteit',
    ])
    expect(result.results.some((r) => r.rule_id === 'ren_oppervlak_min')).toBe(false)
  })

  it('behandelt nul kippen of een half aantal ook als ontbrekend', () => {
    expect(validateConfiguration(starter(0)).results[0]?.rule_id).toBe('aantal_kippen_ontbreekt')
    expect(validateConfiguration(starter(2.5)).results[0]?.rule_id).toBe('aantal_kippen_ontbreekt')
  })
})

describe('regelmotor: inrichting, techniek en levering', () => {
  it('waarschuwt bij te weinig nestkasten en zitstok, met een voorstel', () => {
    const config = defaultConfiguration('DEMO-FAMILIE', 8)
    config.parts = { nest_boxes: 1, perches: 1 }
    const nest = find(config, 'nestkasten_min')
    const zit = find(config, 'zitstok_min')
    expect(nest?.severity).toBe('warning')
    expect(nest?.message).toBe('Eén nestkast is bedoeld voor 3 kippen. Voor 8 kippen zijn er 3 nodig. Je hebt er 1.')
    expect(zit?.message).toBe('Elke kip heeft 25 cm zitstok nodig. Voor 8 kippen is dat 200 cm. Je hebt 100 cm.')
    const fixed = applyFix(applyFix(config, nest!.fix_suggestions[0]!), zit!.fix_suggestions[0]!)
    expect(fixed.parts).toEqual({ nest_boxes: 3, perches: 2 })
    expect(find(fixed, 'nestkasten_min')).toBeUndefined()
    expect(find(fixed, 'zitstok_min')).toBeUndefined()
  })

  it('waarschuwt als het aantal kippen niet bij het model past en stelt het andere model voor', () => {
    const capaciteit = find(starter(6), 'model_capaciteit')
    expect(capaciteit?.severity).toBe('warning')
    expect(capaciteit?.message).toBe('Het Starterhok is bedoeld voor 2 tot 4 kippen. Jij hebt 6 kippen opgegeven.')
    expect(capaciteit?.fix_suggestions).toEqual([{ action: 'switch_model', model_id: 'DEMO-FAMILIE', label: 'Kies het Familiehok' }])
  })

  it('blokkeert maten buiten het model en zet ze met één voorstel terug', () => {
    const config = starter(2, (c) => {
      c.dimensions.coop.w = 2000
      c.dimensions.run.d = 1250
    })
    const maten = find(config, 'maten_binnen_model')
    expect(maten?.severity).toBe('blocking')
    const fixed = applyFix(config, maten!.fix_suggestions[0]!)
    expect(fixed.dimensions.coop.w).toBe(1500)
    expect(fixed.dimensions.run.d % 500).toBe(0)
    expect(find(fixed, 'maten_binnen_model')).toBeUndefined()
  })

  it('past de maten aan bij een wissel van model', () => {
    const config = applyFix(starter(6), { action: 'switch_model', model_id: 'DEMO-FAMILIE', label: '' })
    expect(config.model_id).toBe('DEMO-FAMILIE')
    expect(find(config, 'maten_binnen_model')).toBeUndefined()
  })

  it('blokkeert montage bij ophalen', () => {
    const config = starter(2, (c) => {
      c.delivery = { type: 'pickup', postal_area: null, mounting: true }
    })
    const montage = find(config, 'montage_alleen_bij_bezorging')
    expect(montage?.severity).toBe('blocking')
    expect(find(applyFix(config, montage!.fix_suggestions[0]!), 'montage_alleen_bij_bezorging')).toBeUndefined()
  })

  it('zet blokkades voor waarschuwingen en waarschuwingen voor tips', () => {
    const config = defaultConfiguration('DEMO-FAMILIE', 8)
    config.parts = { nest_boxes: 1, perches: 1 }
    config.dimensions.run = { w: 2000, d: 2000 }
    const order = validateConfiguration(config).results.map((r) => r.severity)
    expect(order).toEqual([...order].sort((a, b) => ['blocking', 'warning', 'tip'].indexOf(a) - ['blocking', 'warning', 'tip'].indexOf(b)))
    expect(order[0]).toBe('blocking')
    expect(order.at(-1)).toBe('tip')
  })

  it('laat het oorspronkelijke ontwerp ongewijzigd bij een herstelvoorstel', () => {
    const config = starter(4)
    const kopie = structuredClone(config)
    applyFix(config, { action: 'set_animals', to: 2, label: '' })
    expect(config).toEqual(kopie)
  })
})
