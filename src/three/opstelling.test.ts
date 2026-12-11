import { describe, expect, it } from 'vitest'
import { defaultConfiguration, priceConfiguration, type Configuration, type Placement } from '../core'
import {
  binnenNachthok,
  dakMaten,
  dupliceer,
  halveMaat,
  heeftEigenPlekken,
  kanSlepen,
  kanToevoegen,
  maakOnderdelen,
  maten,
  renZijden,
  verwijder,
  voegToe,
  VLOER_BOVEN,
  WAND,
} from './opstelling'

const STARTER = defaultConfiguration('DEMO-STARTER', 4)
const met = (placement: Placement): Configuration => ({ ...STARTER, placement })

describe('opstelling van de 3D-studio', () => {
  it('zet nachthok en ren naast elkaar, net als de plattegrond, met de ren in het midden', () => {
    const lijst = maakOnderdelen(STARTER)
    const hok = lijst.find((o) => o.id === 'nachthok')!
    const ren = lijst.find((o) => o.id === 'ren')!
    expect(ren.stand).toEqual({ x: 0, y: 0, z: 0, rot: 0 })
    expect(hok.stand.x + hok.maat.w / 2).toBeCloseTo(ren.stand.x - ren.maat.w / 2)
    // Achterkanten gelijk.
    expect(hok.stand.z - hok.maat.d / 2).toBeCloseTo(ren.stand.z - ren.maat.d / 2)
    expect(hok.spiegel).toBe(false)
  })

  it('draait of spiegelt het nachthok, zodat de kipdeur naar de ren wijst', () => {
    const m = maten(STARTER)
    // Rechts: gespiegeld, niet gedraaid.
    const rechts = maakOnderdelen(met({ mode: 'langs', side: 'rechts', offset: 0 })).find((o) => o.id === 'nachthok')!
    expect(rechts.spiegel).toBe(true)
    expect(rechts.stand.rot).toBe(0)
    expect(rechts.stand.x - m.cw / 2).toBeCloseTo(m.rw / 2)
    // Achter: een kwartslag gedraaid. Van bovenaf loopt de diepte van het nachthok dan langs de ren.
    const achter = maakOnderdelen(met({ mode: 'langs', side: 'achter', offset: 0 })).find((o) => o.id === 'nachthok')!
    const half = halveMaat(achter.maat, achter.stand.rot)
    expect(half.x).toBeCloseTo(m.cd / 2)
    expect(achter.stand.z + half.z).toBeCloseTo(-m.rd / 2)
    expect(achter.stand.x - half.x).toBeCloseTo(-m.rw / 2)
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

  it('laat de kant van de ren open waar het nachthok ertegen staat', () => {
    const m = maten(STARTER)
    const zijden = renZijden(STARTER)
    // Starter: nachthok 0,8 m diep, ren 3 m diep. Alleen de 2,2 m achter het nachthok krijgt gaas.
    expect(zijden.rechts).toEqual([[-m.rd / 2, m.rd / 2]])
    expect(zijden.achter).toEqual([[-m.rw / 2, m.rw / 2]])
    expect(zijden.links).toHaveLength(1)
    const [a, b] = zijden.links[0]!
    expect(b - a).toBeCloseTo(m.rd - m.cd)

    // Achter de ren, 0,5 m van de linkerkant: gaas links van het nachthok en rechts ervan.
    const achter = renZijden(met({ mode: 'langs', side: 'achter', offset: 500 }))
    expect(achter.links).toEqual([[-m.rd / 2, m.rd / 2]])
    expect(achter.achter).toHaveLength(2)
    expect(achter.achter[0]![1] - achter.achter[0]![0]).toBeCloseTo(0.5)
    expect(achter.achter[1]![1] - achter.achter[1]![0]).toBeCloseTo(m.rw - 0.5 - m.cd)
  })

  it('geeft de ren rondom gaas als het nachthok erin staat of niet te zien is', () => {
    const m = maten(STARTER)
    const vol = { links: [[-m.rd / 2, m.rd / 2]], rechts: [[-m.rd / 2, m.rd / 2]], achter: [[-m.rw / 2, m.rw / 2]], voor: [[-m.rw / 2, m.rw / 2]] }
    expect(renZijden(STARTER, false)).toEqual(vol)
    const binnen = met({ mode: 'binnen', side: 'links', offset: 0 })
    expect(renZijden(binnen)).toEqual(vol)
    // In de ren is de ren hoger dan de nok van het dak, anders steekt het dak door het gaas.
    expect(maten(binnen).renHoogte).toBeGreaterThan(dakMaten(m.cw, m.ch, false).nok)
    expect(maten(STARTER).renHoogte).toBeCloseTo(VLOER_BOVEN + m.ch)
  })
})

describe('per stap kun je alleen bij het onderdeel van die stap', () => {
  const lijst = maakOnderdelen({ ...STARTER, extras: ['DEMO-SLOT'] })
  const sleepbaar = (bewerkbaar: Parameters<typeof kanSlepen>[1]) => lijst.filter((o) => kanSlepen(o, bewerkbaar)).map((o) => o.id)

  it('in de stap Nachthok alleen het nachthok, nooit de ren', () => {
    expect(sleepbaar('nachthok')).toEqual(['nachthok'])
  })

  it('bij de inrichting alleen nestkasten en zitstokken', () => {
    expect(sleepbaar('inrichting')).toEqual(['nestkast-0', 'nestkast-1', 'zitstok-0'])
  })

  it('in de andere stappen niets', () => {
    expect(sleepbaar('niets')).toEqual([])
  })

  it('een oude opstelling met nachthok of ren telt niet meer mee', () => {
    const oud = { nachthok: { x: 5, y: 0, z: 5, rot: 1 }, ren: { x: -5, y: 0, z: 0, rot: 0 } }
    expect(maakOnderdelen(STARTER, oud)).toEqual(maakOnderdelen(STARTER))
    expect(heeftEigenPlekken(oud)).toBe(false)
    expect(heeftEigenPlekken({ 'nestkast-0': { x: 0, y: 0, z: 0, rot: 0 } })).toBe(true)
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
