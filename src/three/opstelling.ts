import { catalog, coopPlacement, planLayout, type Configuration, type Placement, type PlacementSide } from '../core'
import { componentName } from '../ui/labels'

/**
 * Opstelling van de 3D-studio, gebaseerd op de Hok-Studio van Jorn.
 * Puur TypeScript zonder three.js. Zo is het te toetsen en blijft three.js uit de hoofdbundel.
 *
 * Het ontwerp (Configuration) blijft de enige bron voor maten, materialen, aantallen en de plek van het nachthok.
 * De ren staat altijd in het midden. Het nachthok staat waar `placement` in het ontwerp zegt (zie core/placement.ts).
 * De opstelling bewaart alleen waar je de inrichting neerzet en hoe je die draait. Die telt niet mee voor prijs of regels.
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

/** Wat je in een stap in 3D mag slepen. In de andere stappen kijk je alleen. */
export type Bewerkbaar = 'niets' | 'nachthok' | 'inrichting'

export interface Stand {
  x: number
  y: number
  z: number
  /** Draaiing om de verticale as, in radialen. */
  rot: number
}

/** Alleen de inrichting die iemand zelf heeft verplaatst of gedraaid. De rest staat op de standaardplek. */
export type Opstelling = Record<string, Stand>

export interface Onderdeel {
  id: string
  soort: Soort
  sku: string | null
  naam: string
  /** true: de stand is ten opzichte van het nachthok, dus het onderdeel beweegt mee. */
  inNachthok: boolean
  stand: Stand
  /** Alleen bij het nachthok: gespiegeld, zodat de kipdeur in de linkerwand zit. */
  spiegel?: boolean
  maat: { w: number; h: number; d: number }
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
  /**
   * ASSUMPTION (A17): de ren is even hoog als de bovenkant van de wanden van het nachthok.
   * Staat het nachthok in de ren, dan is de ren 10 cm hoger dan de nok van het dak.
   */
  renHoogte: number
}

/** Zadeldak (Jorn): hoe hoog het dak oploopt, hoe dik het is en waar de nok uitkomt. */
export function dakMaten(cw: number, ch: number, isolatie: boolean): { stijging: number; nok: number } {
  const stijging = Math.min(0.32, Math.max(0.12, cw * 0.16))
  // Dikte van de lagen in bouw.ts: plaat en dakleer, met isolatie ertussen. Plus de helft van de nokbalk.
  const dikte = isolatie ? 0.085 : 0.035
  return { stijging, nok: VLOER_BOVEN + ch + stijging + dikte + 0.02 }
}

export function maten(config: Configuration): Maten {
  const { coop, run } = config.dimensions
  const cw = coop.w / 1000
  const ch = coop.h / 1000
  const binnen = coopPlacement(config).mode === 'binnen'
  const renHoogte = binnen ? dakMaten(cw, ch, config.materials.roof === 'insulated').nok + 0.1 : VLOER_BOVEN + ch
  return { cw, cd: coop.d / 1000, ch, rw: run.w / 1000, rd: run.d / 1000, renHoogte }
}

/** Stand van het nachthok bij een plek. De ren staat op (0, 0), dus de maten uit de plattegrond gaan direct over. */
export function nachthokStand(config: Configuration, placement?: Placement): { stand: Stand; spiegel: boolean } {
  const c = planLayout(config, placement).coop
  return {
    stand: { x: (c.x + c.w / 2) / 1000, y: 0, z: (c.z + c.d / 2) / 1000, rot: c.turned ? -Math.PI / 2 : 0 },
    spiegel: c.mirrored,
  }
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
  const hok = nachthokStand(config)
  const lijst: Onderdeel[] = [
    {
      id: 'nachthok',
      soort: 'nachthok',
      sku: null,
      naam: 'Nachthok',
      inNachthok: false,
      stand: hok.stand,
      spiegel: hok.spiegel,
      maat: { w: m.cw, h: VLOER_BOVEN + m.ch, d: m.cd },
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
      stand: { x: 0, y: 0, z: 0, rot: 0 },
      maat: { w: m.rw, h: m.renHoogte, d: m.rd },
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
      verwijderbaar: true,
      dupliceerbaar: false,
      opVoorkant: !auto,
    })
  }
  return lijst
}

/** Mag je dit onderdeel in deze stap slepen? In stap Nachthok alleen het nachthok, bij de inrichting alleen nestkasten en zitstokken. */
export function kanSlepen(onderdeel: Onderdeel, bewerkbaar: Bewerkbaar): boolean {
  if (bewerkbaar === 'nachthok') return onderdeel.id === 'nachthok'
  if (bewerkbaar === 'inrichting') return onderdeel.soort === 'nestkast' || onderdeel.soort === 'zitstok'
  return false
}

/** Heeft iemand de inrichting zelf neergezet? Dan kan die terug naar de standaardplek. */
export function heeftEigenPlekken(opstelling: Opstelling): boolean {
  return Object.keys(opstelling).some((id) => id.startsWith('nestkast-') || id.startsWith('zitstok-'))
}

// ---------- Ren tegen het nachthok ----------

type Stuk = [number, number]

/** Delen van elke kant van de ren die gaas krijgen. Links en rechts in z, achter en voor in x, ten opzichte van het midden van de ren. */
export type RenZijden = Record<PlacementSide, Stuk[]>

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

/**
 * Welke delen van de ren krijgen gaas? Staat het nachthok tegen de ren, dan sluit de wand van het nachthok dat stuk af.
 * Staat het in de ren, of is het niet te zien (stap Ren), dan krijgt de ren rondom gaas.
 */
export function renZijden(config: Configuration, metNachthok = true): RenZijden {
  const m = maten(config)
  const z: Stuk = [-m.rd / 2, m.rd / 2]
  const x: Stuk = [-m.rw / 2, m.rw / 2]
  const vol: RenZijden = { links: [z], rechts: [z], achter: [x], voor: [x] }
  if (!metNachthok) return vol
  const plan = planLayout(config)
  if (plan.placement.mode === 'binnen') return vol
  const c = plan.coop
  const { side } = plan.placement
  const gat: Stuk = side === 'links' || side === 'rechts' ? [c.z / 1000, (c.z + c.d) / 1000] : [c.x / 1000, (c.x + c.w) / 1000]
  return { ...vol, [side]: zonder(vol[side], gat) }
}

// ---------- Slepen ----------

/** Raster voor de inrichting. */
export function opRaster(v: number, stap = 0.25): number {
  return Math.round(v / stap) * stap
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
