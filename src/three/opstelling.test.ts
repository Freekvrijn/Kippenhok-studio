import { describe, expect, it } from 'vitest'
import { defaultConfiguration, priceConfiguration } from '../core'
import {
  binnenNachthok,
  dupliceer,
  kanToevoegen,
  maakOnderdelen,
  maatNaSchalen,
  magneetSnap,
  maten,
  naarToegestaneMaat,
  renZijden,
  verwijder,
  voegToe,
  VLOER_BOVEN,
  WAND,
} from './opstelling'

const STARTER = defaultConfiguration('DEMO-STARTER', 4)

describe('opstelling van de 3D-studio', () => {
  it('zet nachthok en ren naast elkaar, net als de plattegrond', () => {
    const lijst = maakOnderdelen(STARTER)
    const hok = lijst.find((o) => o.id === 'nachthok')!
    const ren = lijst.find((o) => o.id === 'ren')!
    expect(hok.stand.x + hok.maat.w / 2).toBeCloseTo(ren.stand.x - ren.maat.w / 2)
    // Achterkanten gelijk.
    expect(hok.stand.z - hok.maat.d / 2).toBeCloseTo(ren.stand.z - ren.maat.d / 2)
  })

  it('tekent precies zoveel nestkasten, zitstokken en extra’s als in het ontwerp staan', () => {
    const config = { ...STARTER, parts: { nest_boxes: 3, perches: 2 }, extras: ['DEMO-AUTO'] }
    const lijst = maakOnderdelen(config)
    expect(lijst.filter((o) => o.soort === 'nestkast')).toHaveLength(3)
    expect(lijst.filter((o) => o.soort === 'zitstok')).toHaveLength(2)
    expect(lijst.filter((o) => o.soort === 'extra').map((o) => o.sku)).toEqual(['DEMO-AUTO'])
  })

  it('houdt de inrichting binnen het nachthok, ook als iemand hem erbuiten zet', () => {
    const m = maten(STARTER)
    const lijst = maakOnderdelen(STARTER, { 'nestkast-0': { x: 5, y: -1, z: -5, rot: 0 } })
    const nest = lijst.find((o) => o.id === 'nestkast-0')!
    expect(nest.stand.x + nest.maat.w / 2).toBeLessThanOrEqual(m.cw / 2 - WAND + 1e-9)
    expect(nest.stand.z - nest.maat.d / 2).toBeGreaterThanOrEqual(-m.cd / 2 + WAND - 1e-9)
    expect(nest.stand.y).toBe(VLOER_BOVEN)
    // Gedraaid telt de diepte in de breedte mee.
    const gedraaid = binnenNachthok({ x: 5, y: 0, z: 0, rot: Math.PI / 2 }, nest.maat, m)
    expect(gedraaid.x + nest.maat.d / 2).toBeCloseTo(m.cw / 2 - WAND)
  })

  it('laat de zijkant van de ren open waar het nachthok ertegen staat', () => {
    const lijst = maakOnderdelen(STARTER)
    const m = maten(STARTER)
    const zijden = renZijden(lijst)
    // Starter: nachthok 0,8 m diep, ren 3 m diep. Alleen de 2,2 m achter het nachthok krijgt gaas.
    expect(zijden.rechts).toEqual([[-m.rd / 2, m.rd / 2]])
    expect(zijden.links).toHaveLength(1)
    const [a, b] = zijden.links[0]!
    expect(b - a).toBeCloseTo(m.rd - m.cd)

    // Staat het nachthok los, dan krijgt de ren aan beide kanten gaas.
    const los = renZijden(maakOnderdelen(STARTER, { nachthok: { x: -5, y: 0, z: 0, rot: 0 } }))
    expect(los.links).toEqual([[-m.rd / 2, m.rd / 2]])
  })

  it('klikt een verschoven nachthok magnetisch tegen de ren (Jorn)', () => {
    const lijst = maakOnderdelen(STARTER)
    const hok = lijst.find((o) => o.id === 'nachthok')!
    const ren = lijst.find((o) => o.id === 'ren')!
    const doelX = ren.stand.x - ren.maat.w / 2 - hok.maat.w / 2
    const pos = magneetSnap('nachthok', { x: doelX - 0.1, z: hok.stand.z + 0.05 }, lijst)
    expect(pos.x).toBeCloseTo(doelX)
    expect(pos.z).toBeCloseTo(hok.stand.z)
    // Te ver weg: niets.
    expect(magneetSnap('nachthok', { x: doelX - 1, z: 4 }, lijst)).toEqual({ x: doelX - 1, z: 4 })
  })
})

describe('onderdelen uit de bibliotheek', () => {
  it('een nestkast toevoegen verhoogt het aantal en de prijs rekent mee', () => {
    const voor = priceConfiguration(STARTER)
    const w = voegToe(STARTER, {}, 'nestkast')!
    expect(w.config.parts.nest_boxes).toBe(STARTER.parts.nest_boxes + 1)
    expect(w.id).toBe(`nestkast-${STARTER.parts.nest_boxes}`)
    const na = priceConfiguration(w.config)
    expect(voor.ok && na.ok).toBe(true)
    if (voor.ok && na.ok) expect(na.breakdown.total_incl_cents).toBeGreaterThan(voor.breakdown.total_incl_cents)
    // Het origineel is niet aangepast.
    expect(STARTER.parts.nest_boxes).toBe(2)
  })

  it('een extra kan maar één keer, en alleen als hij in de catalogus staat', () => {
    const w = voegToe(STARTER, {}, 'DEMO-SLOT')!
    expect(w.config.extras).toEqual(['DEMO-SLOT'])
    expect(kanToevoegen(w.config, 'DEMO-SLOT')).toBe(false)
    expect(voegToe(w.config, {}, 'DEMO-SLOT')).toBeNull()
    expect(kanToevoegen(STARTER, 'DEMO-ONBEKEND')).toBe(false)
  })

  it('stopt bij 10, net als de stap Inrichting', () => {
    const vol = { ...STARTER, parts: { nest_boxes: 10, perches: 10 } }
    expect(voegToe(vol, {}, 'nestkast')).toBeNull()
    expect(voegToe(vol, {}, 'zitstok')).toBeNull()
  })

  it('verwijderen schuift de plekken van de rest op', () => {
    const config = { ...STARTER, parts: { nest_boxes: 3, perches: 1 } }
    const plek = (x: number) => ({ x, y: VLOER_BOVEN, z: 0, rot: 0 })
    const w = verwijder(config, { 'nestkast-0': plek(-0.2), 'nestkast-1': plek(0), 'nestkast-2': plek(0.2) }, 'nestkast-1')!
    expect(w.config.parts.nest_boxes).toBe(2)
    expect(w.opstelling).toEqual({ 'nestkast-0': plek(-0.2), 'nestkast-1': plek(0.2) })
  })

  it('het nachthok en de ren kun je niet verwijderen', () => {
    expect(verwijder(STARTER, {}, 'nachthok')).toBeNull()
    expect(verwijder(STARTER, {}, 'ren')).toBeNull()
    const lijst = maakOnderdelen(STARTER)
    expect(lijst.find((o) => o.id === 'nachthok')!.verwijderbaar).toBe(false)
  })

  it('dupliceren zet een kopie naast het origineel', () => {
    const lijst = maakOnderdelen(STARTER)
    const nest = lijst.find((o) => o.id === 'nestkast-0')!
    const w = dupliceer(STARTER, {}, nest)!
    expect(w.config.parts.nest_boxes).toBe(STARTER.parts.nest_boxes + 1)
    expect(w.opstelling[w.id!]!.x).toBeGreaterThan(nest.stand.x)
  })
})

describe('schalen in de studio', () => {
  it('rondt af op de toegestane maten van het model', () => {
    const range = { min: 900, max: 1500, step: 100, standard: 1200 }
    expect(naarToegestaneMaat(1.26, range)).toBe(1300)
    expect(naarToegestaneMaat(0.2, range)).toBe(900)
    expect(naarToegestaneMaat(9, range)).toBe(1500)
  })

  it('past alleen de maten van het ontwerp aan', () => {
    const nieuw = maatNaSchalen(STARTER, 'nachthok', { x: 1.25, y: 1, z: 1 })!
    expect(nieuw.dimensions.coop).toEqual({ w: 1500, d: 800, h: 900 })
    expect(nieuw.dimensions.run).toEqual(STARTER.dimensions.run)
    // Kleiner dan een stap: geen wijziging.
    expect(maatNaSchalen(STARTER, 'nachthok', { x: 1.02, y: 1, z: 1 })).toBeNull()
    expect(maatNaSchalen(STARTER, 'nestkast-0', { x: 2, y: 2, z: 2 })).toBeNull()
  })
})
