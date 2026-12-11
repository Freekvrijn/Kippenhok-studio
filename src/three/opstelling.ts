import { catalog, findModel, type Configuration, type Range } from '../core'
import { componentName } from '../ui/labels'

/**
 * Opstelling van de 3D-studio, gebaseerd op de Hok-Studio van Jorn.
 * Puur TypeScript zonder three.js. Zo is het te toetsen en blijft three.js uit de hoofdbundel.
 *
 * Het ontwerp (Configuration) blijft de enige bron voor maten, materialen en aantallen, en dus voor de prijs.
 * De opstelling bewaart alleen waar je onderdelen neerzet en hoe je ze draait. Die telt niet mee voor prijs of regels.
 * Alles rekent in meters en radialen.
 */

/** ASSUMPTION (A17): het nachthok staat op pootjes van 30 cm. */
export const POOT = 0.3
export const VLOER = 0.03
export const VLOER_BOVEN = POOT + VLOER
export const WAND = 0.04
/** Kipdeur 40 × 40 cm in de zijwand naar de ren (DEMO-DEUR-40). */
export const KIPDEUR = { b: 0.4, h: 0.4 }
/** Nestkast voor 3 kippen (DEMO-NEST-3). */
export const NEST = { w: 0.3, h: 0.3, d: 0.32 }
export const ZITSTOK_DIKTE = 0.04
export const MAX_AANTAL = 10
/** Type voor slepen uit de onderdelenbibliotheek naar de 3D-weergave. */
export const SLEEP_TYPE = 'application/x-hokstudio-onderdeel'

export type Soort = 'nachthok' | 'ren' | 'nestkast' | 'zitstok' | 'extra'

export interface Stand {
  x: number
  y: number
  z: number
  /** Draaiing om de verticale as, in radialen. */
  rot: number
}

/** Alleen de onderdelen die iemand zelf heeft verplaatst of gedraaid. De rest staat op de standaardplek. */
export type Opstelling = Record<string, Stand>

export interface Onderdeel {
  id: string
  soort: Soort
  sku: string | null
  naam: string
  /** true: de stand is ten opzichte van het nachthok, dus het onderdeel beweegt mee. */
  inNachthok: boolean
  stand: Stand
  maat: { w: number; h: number; d: number }
  verplaatsbaar: boolean
  verwijderbaar: boolean
  dupliceerbaar: boolean
  /** Zit aan de voorkant. In de binnenweergave is de voorkant weggelaten. */
  opVoorkant: boolean
}

export interface Maten {
  cw: number
  cd: number
  ch: number
  rw: number
  rd: number
  /** ASSUMPTION (A17): de ren is even hoog als de bovenkant van de wanden van het nachthok. */
  renHoogte: number
}

export function maten(config: Configuration): Maten {
  const { coop, run } = config.dimensions
  const ch = coop.h / 1000
  return { cw: coop.w / 1000, cd: coop.d / 1000, ch, rw: run.w / 1000, rd: run.d / 1000, renHoogte: VLOER_BOVEN + ch }
}

/** Werkdeur in de voorwand, voor het schoonmaken. Alleen voor de weergave. */
export function werkdeur(m: Maten): { b: number; h: number; x: number } {
  const b = Math.max(0.3, Math.min(0.55, m.cw - 0.35))
  const h = Math.max(0.3, Math.min(0.55, m.ch - 0.15))
  return { b, h, x: -m.cw / 2 + 0.1 + b / 2 }
}

const clamp = (v: number, min: number, max: number) => (min > max ? (min + max) / 2 : Math.min(max, Math.max(min, v)))

/** Halve maat in x en z van een onderdeel dat om de verticale as gedraaid is. */
export function halveMaat(maat: { w: number; d: number }, rot: number): { x: number; z: number } {
  const c = Math.abs(Math.cos(rot))
  const s = Math.abs(Math.sin(rot))
  return { x: (c * maat.w + s * maat.d) / 2, z: (s * maat.w + c * maat.d) / 2 }
}

/** Houdt de inrichting binnen de wanden, de vloer en het plafond van het nachthok. */
export function binnenNachthok(stand: Stand, maat: Onderdeel['maat'], m: Maten): Stand {
  const half = halveMaat(maat, stand.rot)
  const bx = m.cw / 2 - WAND
  const bz = m.cd / 2 - WAND
  return {
    x: clamp(stand.x, -bx + half.x, bx - half.x),
    y: clamp(stand.y, VLOER_BOVEN, VLOER_BOVEN + m.ch - maat.h),
    z: clamp(stand.z, -bz + half.z, bz - half.z),
    rot: stand.rot,
  }
}

function zitstokLengte(m: Maten): number {
  return Math.max(0.3, Math.min(1, m.cw - 2 * WAND - 0.02))
}

/** Standaardplek van nestkast i: tegen de achterwand, in rijen naast elkaar en daarna op elkaar. */
function nestStandaard(i: number, n: number, m: Maten): Stand {
  const tussen = 0.03
  const perRij = Math.max(1, Math.floor((m.cw - 2 * WAND + tussen) / (NEST.w + tussen)))
  const rij = Math.floor(i / perRij)
  const kolom = i % perRij
  const inRij = Math.min(perRij, n - rij * perRij)
  const breedte = inRij * (NEST.w + tussen) - tussen
  return {
    x: -breedte / 2 + NEST.w / 2 + kolom * (NEST.w + tussen),
    y: VLOER_BOVEN + rij * NEST.h,
    z: -m.cd / 2 + WAND + NEST.d / 2 + 0.01,
    rot: 0,
  }
}

/** Standaardplek van zitstok i: dwars door het hok, oplopend naar achteren. */
function zitstokStandaard(i: number, n: number, m: Maten): Stand {
  const voor = m.cd / 2 - WAND - 0.12
  const achter = -m.cd / 2 + WAND + NEST.d + 0.1
  let z: number
  if (achter > voor) z = voor
  else if (n === 1) z = (voor + achter) / 2
  else z = voor + ((achter - voor) * i) / (n - 1)
  return { x: 0, y: VLOER_BOVEN + 0.3 + i * 0.1, z, rot: 0 }
}

/** Alle onderdelen van het ontwerp, met hun stand. De opstelling past alleen de plek aan, nooit de aantallen. */
export function maakOnderdelen(config: Configuration, opstelling: Opstelling = {}): Onderdeel[] {
  const m = maten(config)
  const W = m.cw + m.rw
  const D = Math.max(m.cd, m.rd)
  const los = (id: string, standaard: Stand): Stand => {
    const s = opstelling[id] ?? standaard
    return { x: s.x, y: 0, z: s.z, rot: s.rot }
  }
  const lijst: Onderdeel[] = [
    {
      id: 'nachthok',
      soort: 'nachthok',
      sku: null,
      naam: 'Nachthok',
      inNachthok: false,
      stand: los('nachthok', { x: -W / 2 + m.cw / 2, y: 0, z: -D / 2 + m.cd / 2, rot: 0 }),
      maat: { w: m.cw, h: VLOER_BOVEN + m.ch, d: m.cd },
      verplaatsbaar: true,
      verwijderbaar: false,
      dupliceerbaar: false,
      opVoorkant: false,
    },
    {
      id: 'ren',
      soort: 'ren',
      sku: null,
      naam: 'Ren',
      inNachthok: false,
      stand: los('ren', { x: -W / 2 + m.cw + m.rw / 2, y: 0, z: -D / 2 + m.rd / 2, rot: 0 }),
      maat: { w: m.rw, h: m.renHoogte, d: m.rd },
      verplaatsbaar: true,
      verwijderbaar: false,
      dupliceerbaar: false,
      opVoorkant: false,
    },
  ]

  const nests = config.parts.nest_boxes
  for (let i = 0; i < nests; i += 1) {
    const id = `nestkast-${i}`
    const maat = { ...NEST }
    lijst.push({
      id,
      soort: 'nestkast',
      sku: 'DEMO-NEST-3',
      naam: `Nestkast ${i + 1}`,
      inNachthok: true,
      stand: binnenNachthok(opstelling[id] ?? nestStandaard(i, nests, m), maat, m),
      maat,
      verplaatsbaar: true,
      verwijderbaar: true,
      dupliceerbaar: nests < MAX_AANTAL,
      opVoorkant: false,
    })
  }

  const perches = config.parts.perches
  for (let i = 0; i < perches; i += 1) {
    const id = `zitstok-${i}`
    const maat = { w: zitstokLengte(m), h: ZITSTOK_DIKTE, d: ZITSTOK_DIKTE }
    lijst.push({
      id,
      soort: 'zitstok',
      sku: 'DEMO-ZIT-100',
      naam: `Zitstok ${i + 1}`,
      inNachthok: true,
      stand: binnenNachthok(opstelling[id] ?? zitstokStandaard(i, perches, m), maat, m),
      maat,
      verplaatsbaar: true,
      verwijderbaar: true,
      dupliceerbaar: perches < MAX_AANTAL,
      opVoorkant: false,
    })
  }

  // Extra's zitten vast aan het nachthok: de deuropener naast de kipdeur, het slot op de werkdeur.
  for (const sku of config.extras) {
    if (!catalog.extras.includes(sku)) continue
    const deur = werkdeur(m)
    const auto = sku === 'DEMO-AUTO'
    lijst.push({
      id: `extra-${sku}`,
      soort: 'extra',
      sku,
      naam: componentName(sku),
      inNachthok: true,
      stand: auto
        ? { x: m.cw / 2 + 0.03, y: VLOER_BOVEN + 0.12, z: clamp(-(KIPDEUR.b / 2 + 0.1), -m.cd / 2 + 0.07, 0), rot: 0 }
        : { x: deur.x + deur.b / 2 - 0.12, y: VLOER_BOVEN + 0.06 + deur.h / 2 - 0.06, z: m.cd / 2 + 0.02, rot: 0 },
      maat: auto ? { w: 0.06, h: 0.16, d: 0.12 } : { w: 0.07, h: 0.12, d: 0.03 },
      verplaatsbaar: false,
      verwijderbaar: true,
      dupliceerbaar: false,
      opVoorkant: !auto,
    })
  }
  return lijst
}

/** Heeft iemand het nachthok of de ren verplaatst? Dan wijkt de 3D-opstelling af van de plattegrond. */
export function isVerplaatst(opstelling: Opstelling): boolean {
  return 'nachthok' in opstelling || 'ren' in opstelling
}

// ---------- Ren tegen het nachthok ----------

type Stuk = [number, number]

function zonder(stukken: Stuk[], weg: Stuk): Stuk[] {
  const uit: Stuk[] = []
  for (const [a, b] of stukken) {
    if (weg[1] <= a || weg[0] >= b) {
      uit.push([a, b])
      continue
    }
    if (weg[0] - a > 0.02) uit.push([a, weg[0]])
    if (b - weg[1] > 0.02) uit.push([weg[1], b])
  }
  return uit
}

const recht = (rot: number) => Math.abs(Math.sin(rot)) < 1e-3

/**
 * Welke delen van de linker- en rechterzijde van de ren krijgen gaas?
 * Staat het nachthok er recht tegenaan, dan sluit de wand van het nachthok dat stuk af. Waarden zijn z ten opzichte van de ren.
 */
export function renZijden(lijst: Onderdeel[]): { links: Stuk[]; rechts: Stuk[] } {
  const hok = lijst.find((o) => o.id === 'nachthok')
  const ren = lijst.find((o) => o.id === 'ren')
  if (!hok || !ren) return { links: [], rechts: [] }
  const vol: Stuk[] = [[-ren.maat.d / 2, ren.maat.d / 2]]
  if (Math.abs(ren.stand.rot) > 1e-3 || !recht(hok.stand.rot)) return { links: vol, rechts: vol }
  const half = halveMaat(hok.maat, hok.stand.rot)
  const hokZ: Stuk = [hok.stand.z - half.z - ren.stand.z, hok.stand.z + half.z - ren.stand.z]
  const tegenLinks = Math.abs(hok.stand.x + half.x - (ren.stand.x - ren.maat.w / 2)) < 0.03
  const tegenRechts = Math.abs(hok.stand.x - half.x - (ren.stand.x + ren.maat.w / 2)) < 0.03
  return { links: tegenLinks ? zonder(vol, hokZ) : vol, rechts: tegenRechts ? zonder(vol, hokZ) : vol }
}

// ---------- Slepen ----------

/** Raster van 25 cm, zoals bij Jorn. */
export function opRaster(v: number, stap = 0.25): number {
  return Math.round(v / stap) * stap
}

/**
 * Magnetisch aansluiten (Jorn): komt een nachthok of ren binnen 16 cm van een rand of het midden van de ander, dan klikt hij vast.
 * Uitgebreid met het gelijk leggen van de achter- of voorkant, zoals in de standaardopstelling.
 */
export function magneetSnap(id: string, pos: { x: number; z: number }, lijst: Onderdeel[], drempel = 0.16): { x: number; z: number } {
  const zelf = lijst.find((o) => o.id === id)
  if (!zelf) return pos
  const h = halveMaat(zelf.maat, zelf.stand.rot)
  let { x, z } = pos
  for (const ander of lijst) {
    if (ander.id === id || ander.inNachthok) continue
    const a = halveMaat(ander.maat, ander.stand.rot)
    const ax = ander.stand.x
    const az = ander.stand.z
    if (Math.abs(z - az) < a.z + h.z + drempel) {
      for (const doel of [ax, ax + a.x + h.x, ax - a.x - h.x]) {
        if (Math.abs(x - doel) < drempel) x = doel
      }
    }
    if (Math.abs(x - ax) < a.x + h.x + drempel) {
      for (const doel of [az, az + a.z + h.z, az - a.z - h.z, az - a.z + h.z, az + a.z - h.z]) {
        if (Math.abs(z - doel) < drempel) z = doel
      }
    }
  }
  return { x, z }
}

/** Een maat uit de studio (in meters) naar de dichtstbijzijnde toegestane maat van het model (in mm). */
export function naarToegestaneMaat(meters: number, range: Range): number {
  const mm = meters * 1000
  const stap = Math.round((mm - range.min) / range.step)
  return Math.min(range.max, Math.max(range.min, range.min + stap * range.step))
}

/** Nieuwe maten na het schalen van het nachthok of de ren in de studio. Geeft null als er niets verandert. */
export function maatNaSchalen(config: Configuration, id: string, schaal: { x: number; y: number; z: number }): Configuration | null {
  const model = findModel(config.model_id)
  if (!model) return null
  const m = maten(config)
  const next = structuredClone(config)
  if (id === 'nachthok') {
    next.dimensions.coop = {
      w: naarToegestaneMaat(m.cw * schaal.x, model.coop.w),
      d: naarToegestaneMaat(m.cd * schaal.z, model.coop.d),
      h: naarToegestaneMaat(m.ch * schaal.y, model.coop.h),
    }
  } else if (id === 'ren') {
    next.dimensions.run = { w: naarToegestaneMaat(m.rw * schaal.x, model.run.w), d: naarToegestaneMaat(m.rd * schaal.z, model.run.d) }
  } else {
    return null
  }
  return JSON.stringify(next.dimensions) === JSON.stringify(config.dimensions) ? null : next
}

// ---------- Onderdelen toevoegen, dupliceren en verwijderen ----------

/** Wat je uit de onderdelenbibliotheek kunt toevoegen: 'nestkast', 'zitstok' of de SKU van een extra. Alleen onderdelen met een prijsregel. */
export type Toevoeging = string

export interface Bibliotheekitem {
  wat: Toevoeging
  naam: string
  /** Korte naam op de knop. */
  kort: string
  uitleg: string
}

const KORT: Record<string, string> = { 'DEMO-SLOT': 'Slot', 'DEMO-AUTO': 'Deuropener' }

export function bibliotheek(): Bibliotheekitem[] {
  return [
    { wat: 'nestkast', naam: 'Nestkast', kort: 'Nestkast', uitleg: 'Voor 3 kippen' },
    { wat: 'zitstok', naam: 'Zitstok', kort: 'Zitstok', uitleg: '100 cm' },
    ...catalog.extras.map((sku) => ({ wat: sku, naam: componentName(sku), kort: KORT[sku] ?? componentName(sku), uitleg: 'Extra' })),
  ]
}

export function kanToevoegen(config: Configuration, wat: Toevoeging): boolean {
  if (wat === 'nestkast') return config.parts.nest_boxes < MAX_AANTAL
  if (wat === 'zitstok') return config.parts.perches < MAX_AANTAL
  return catalog.extras.includes(wat) && !config.extras.includes(wat)
}

export interface Wijziging {
  config: Configuration
  opstelling: Opstelling
  /** Het onderdeel dat erbij kwam, om meteen te kiezen. */
  id: string | null
}

export function voegToe(config: Configuration, opstelling: Opstelling, wat: Toevoeging, stand?: Stand): Wijziging | null {
  if (!kanToevoegen(config, wat)) return null
  const next = structuredClone(config)
  let id: string
  if (wat === 'nestkast') {
    id = `nestkast-${next.parts.nest_boxes}`
    next.parts.nest_boxes += 1
  } else if (wat === 'zitstok') {
    id = `zitstok-${next.parts.perches}`
    next.parts.perches += 1
  } else {
    id = `extra-${wat}`
    next.extras = [...next.extras, wat]
  }
  const nieuw = { ...opstelling }
  delete nieuw[id]
  if (stand && !id.startsWith('extra-')) nieuw[id] = stand
  return { config: next, opstelling: nieuw, id }
}

/** Schuift de opstelling op na het weghalen van nummer i, zodat de rest op zijn plek blijft. */
function schuifOp(opstelling: Opstelling, soort: string, i: number, n: number): Opstelling {
  const nieuw = { ...opstelling }
  for (let j = i; j < n - 1; j += 1) {
    const volgende = opstelling[`${soort}-${j + 1}`]
    if (volgende) nieuw[`${soort}-${j}`] = volgende
    else delete nieuw[`${soort}-${j}`]
  }
  delete nieuw[`${soort}-${n - 1}`]
  return nieuw
}

export function verwijder(config: Configuration, opstelling: Opstelling, id: string): Wijziging | null {
  const next = structuredClone(config)
  const [soort, nummer] = [id.slice(0, id.lastIndexOf('-')), Number(id.slice(id.lastIndexOf('-') + 1))]
  if (soort === 'nestkast' && nummer < next.parts.nest_boxes) {
    const n = next.parts.nest_boxes
    next.parts.nest_boxes -= 1
    return { config: next, opstelling: schuifOp(opstelling, soort, nummer, n), id: null }
  }
  if (soort === 'zitstok' && nummer < next.parts.perches) {
    const n = next.parts.perches
    next.parts.perches -= 1
    return { config: next, opstelling: schuifOp(opstelling, soort, nummer, n), id: null }
  }
  if (id.startsWith('extra-')) {
    const sku = id.slice('extra-'.length)
    if (!next.extras.includes(sku)) return null
    next.extras = next.extras.filter((x) => x !== sku)
    return { config: next, opstelling, id: null }
  }
  return null
}

/** Dupliceren (Jorn): een kopie van een nestkast of zitstok, iets naast het origineel. */
export function dupliceer(config: Configuration, opstelling: Opstelling, onderdeel: Onderdeel): Wijziging | null {
  if (!onderdeel.dupliceerbaar || (onderdeel.soort !== 'nestkast' && onderdeel.soort !== 'zitstok')) return null
  const s = onderdeel.stand
  const stap = onderdeel.soort === 'nestkast' ? onderdeel.maat.w + 0.03 : 0.1
  const stand = onderdeel.soort === 'nestkast' ? { ...s, x: s.x + stap } : { ...s, z: s.z - stap, y: s.y + 0.05 }
  return voegToe(config, opstelling, onderdeel.soort, stand)
}
