import { defaultConfiguration } from '../config'
import type { Bom, Configuration, PriceOptions, PriceProblem } from '../types'

/**
 * Golden cases voor de prijs: vaste voorbeelden met een uitkomst die met de hand is uitgerekend.
 * De verwachte bedragen komen dus niet uit de prijsmotor. Wijkt de motor af, dan faalt de toets.
 * Alle prijzen zijn fictieve testprijzen (bijlage E van de PRD).
 */
export interface GoldenCase {
  id: string
  titel: string
  handberekening: string[]
  invoer: { config: Configuration; options?: PriceOptions } | { bom: Bom }
  verwacht:
    | { ok: true; regels?: number[]; subtotaal_excl: number; btw: number; totaal_incl: number }
    | { ok: false; probleem: PriceProblem['kind']; veld: string }
}

type Patch = {
  coop?: Partial<Configuration['dimensions']['coop']>
  run?: Partial<Configuration['dimensions']['run']>
  materials?: Partial<Configuration['materials']>
  parts?: Partial<Configuration['parts']>
  extras?: string[]
  delivery?: Partial<Configuration['delivery']>
}

function ontwerp(model: 'DEMO-STARTER' | 'DEMO-FAMILIE', kippen: number, patch: Patch = {}): Configuration {
  const base = defaultConfiguration(model, kippen)
  return {
    ...base,
    dimensions: { coop: { ...base.dimensions.coop, ...patch.coop }, run: { ...base.dimensions.run, ...patch.run } },
    materials: { ...base.materials, ...patch.materials },
    parts: { nest_boxes: 1, perches: 1, ...patch.parts },
    extras: patch.extras ?? [],
    delivery: { ...base.delivery, ...patch.delivery },
    meta: { source: 'seed', created_at: '2026-12-10T12:00:00Z' },
  }
}

const OPHALEN = { type: 'pickup', postal_area: null, mounting: false } as const

/** Leerdoel 1: de basisopstelling van één hokmodel. */
export const BASIS = ontwerp('DEMO-STARTER', 2)
/** Leerdoel 1: dezelfde opstelling met één extra optie. */
export const BASIS_MET_OPTIE = ontwerp('DEMO-STARTER', 2, { extras: ['DEMO-AUTO'] })
/** Leerdoel 1: dezelfde opstelling met een optie waarvoor geen prijs is vastgelegd. */
export const BASIS_ZONDER_PRIJS = ontwerp('DEMO-STARTER', 2, { materials: { color: 'op_maat' } })

export const GOLDEN_CASES: GoldenCase[] = [
  {
    id: 'G01',
    titel: 'Starterhok, basisopstelling, bezorging regio A',
    handberekening: [
      'Omtrek nachthok 2 × (1,2 + 0,8) = 4,0 m: 3 panelen van 120 cm en 1 paneel van 60 cm',
      '3 × € 45,00 = € 135,00 en 1 × € 26,00 = € 26,00',
      'Vloer 1,2 × 0,8 = 0,96 m² × € 32,00 = € 30,72',
      'Dak standaard € 120,00, kipdeur € 28,00, 1 nestkast € 35,00, 1 zitstok € 9,00',
      'Gaas: omtrek ren 2 × (2 + 3) = 10 m × € 7,00 = € 70,00',
      'Onderdelen samen: € 453,72',
      'Bezorging regio A: € 49,00. Subtotaal exclusief btw: € 502,72',
      'Btw 21%: € 105,5712, afgerond € 105,57',
      'Totaal inclusief btw: € 608,29',
    ],
    invoer: { config: BASIS },
    verwacht: {
      ok: true,
      regels: [13500, 2600, 3072, 12000, 2800, 3500, 900, 7000],
      subtotaal_excl: 50272,
      btw: 10557,
      totaal_incl: 60829,
    },
  },
  {
    id: 'G02',
    titel: 'Starterhok, basisopstelling met één extra: automatische deuropener',
    handberekening: [
      'Onderdelen van de basisopstelling: € 453,72',
      'Automatische deuropener: € 89,00. Onderdelen samen: € 542,72',
      'Bezorging regio A: € 49,00. Subtotaal exclusief btw: € 591,72',
      'Btw 21%: € 124,2612, afgerond € 124,26',
      'Totaal inclusief btw: € 715,98',
      'Verschil met de basis: € 107,69. Dat is € 89,00 plus 21% btw.',
    ],
    invoer: { config: BASIS_MET_OPTIE },
    verwacht: {
      ok: true,
      regels: [13500, 2600, 3072, 12000, 2800, 3500, 900, 7000, 8900],
      subtotaal_excl: 59172,
      btw: 12426,
      totaal_incl: 71598,
    },
  },
  {
    id: 'G03',
    titel: 'Starterhok met kleur op maat: de prijs ontbreekt',
    handberekening: [
      'Voor "Kleur op maat" staat geen prijs in de testprijslijst.',
      'Verwacht: geen totaal. Het systeem noemt het onderdeel en vraagt om controle door een medewerker.',
    ],
    invoer: { config: BASIS_ZONDER_PRIJS },
    verwacht: { ok: false, probleem: 'missing_price', veld: 'DEMO-KLEUR-MAAT' },
  },
  {
    id: 'G04',
    titel: 'Voorbeeldberekening uit de PRD (9.7), met een vaste stuklijst',
    handberekening: [
      '6 × € 45,00 + € 120,00 + € 35,00 + € 28,00 = € 453,00',
      'Maatwerktoeslag € 35,00 en bezorging € 49,00. Subtotaal: € 537,00',
      'Btw 21%: € 112,77. Totaal: € 649,77',
    ],
    invoer: {
      bom: {
        lines: [
          { sku: 'DEMO-PAN-120', name: 'Wandpaneel 120 cm', unit: 'stuk', qty_milli: 6000, explain: 'PRD 9.7' },
          { sku: 'DEMO-DAK-STD', name: 'Dak standaard (hout)', unit: 'stuk', qty_milli: 1000, explain: 'PRD 9.7' },
          { sku: 'DEMO-NEST-3', name: 'Nestkast (3 kippen)', unit: 'stuk', qty_milli: 1000, explain: 'PRD 9.7' },
          { sku: 'DEMO-DEUR-40', name: 'Kipdeur 40 × 40', unit: 'stuk', qty_milli: 1000, explain: 'PRD 9.7' },
        ],
        surcharges: [{ type: 'custom_size', label: 'Maatwerktoeslag', explain: 'Afwijkende breedte' }],
        delivery: { key: 'AREA_A', label: 'Bezorging regio A' },
        problems: [],
      },
    },
    verwacht: { ok: true, regels: [27000, 12000, 3500, 2800], subtotaal_excl: 53700, btw: 11277, totaal_incl: 64977 },
  },
  {
    id: 'G05',
    titel: 'Starterhok met dak met isolatie en zwaar gaas, ophalen',
    handberekening: [
      'Panelen € 161,00, vloer € 30,72, dak met isolatie € 185,00, deur € 28,00, nestkast € 35,00, zitstok € 9,00',
      'Zwaar gaas 10 m × € 11,00 = € 110,00. Subtotaal: € 558,72',
      'Btw: € 117,33. Totaal: € 676,05',
    ],
    invoer: { config: ontwerp('DEMO-STARTER', 2, { materials: { roof: 'insulated', mesh: 'heavy' }, delivery: OPHALEN }) },
    verwacht: { ok: true, subtotaal_excl: 55872, btw: 11733, totaal_incl: 67605 },
  },
  {
    id: 'G06',
    titel: 'Starterhok op de grootste maat, 2 nestkasten, regio B, met montage',
    handberekening: [
      'Omtrek 2 × (1,5 + 0,9) = 4,8 m: 4 panelen van 120 cm = € 180,00',
      'Vloer 1,35 m² × € 32,00 = € 43,20. Dak € 120,00, deur € 28,00, 2 nestkasten € 70,00, zitstok € 9,00',
      'Gaas 14 m × € 7,00 = € 98,00. Montage € 75,00. Onderdelen: € 623,20',
      'Maatwerktoeslag € 35,00, bezorging regio B € 69,00. Subtotaal: € 727,20',
      'Btw: € 152,71. Totaal: € 879,91',
    ],
    invoer: {
      config: ontwerp('DEMO-STARTER', 4, {
        coop: { w: 1500, d: 900, h: 1000 },
        run: { w: 3000, d: 4000 },
        parts: { nest_boxes: 2, perches: 1 },
        delivery: { type: 'delivery', postal_area: 'AREA_B', mounting: true },
      }),
    },
    verwacht: { ok: true, subtotaal_excl: 72720, btw: 15271, totaal_incl: 87991 },
  },
  {
    id: 'G07',
    titel: 'Starterhok op de kleinste maat, kleine ren, ophalen',
    handberekening: [
      'Omtrek 2 × (0,9 + 0,6) = 3,0 m: 2 panelen van 120 cm en 1 van 60 cm = € 116,00',
      'Vloer 0,54 m² × € 32,00 = € 17,28. Dak € 120,00, deur € 28,00, nestkast € 35,00, zitstok € 9,00',
      'Gaas 6 m × € 7,00 = € 42,00. Onderdelen: € 367,28. Maatwerktoeslag € 35,00. Subtotaal: € 402,28',
      'Btw: € 84,4788, afgerond € 84,48. Totaal: € 486,76',
    ],
    invoer: {
      config: ontwerp('DEMO-STARTER', 2, {
        coop: { w: 900, d: 600, h: 800 },
        run: { w: 1000, d: 2000 },
        delivery: OPHALEN,
      }),
    },
    verwacht: { ok: true, subtotaal_excl: 40228, btw: 8448, totaal_incl: 48676 },
  },
  {
    id: 'G08',
    titel: 'Familiehok, standaardmaat, 6 kippen, regio A',
    handberekening: [
      'Omtrek 2 × (1,8 + 1,0) = 5,6 m: 4 panelen van 120 cm en 2 van 60 cm = € 232,00',
      'Vloer 1,8 m² × € 32,00 = € 57,60. Dak € 120,00, deur € 28,00, 2 nestkasten € 70,00, 2 zitstokken € 18,00',
      'Gaas 18 m × € 7,00 = € 126,00. Onderdelen: € 651,60. Bezorging € 49,00. Subtotaal: € 700,60',
      'Btw: € 147,126, afgerond € 147,13. Totaal: € 847,73',
    ],
    invoer: { config: ontwerp('DEMO-FAMILIE', 6, { parts: { nest_boxes: 2, perches: 2 } }) },
    verwacht: { ok: true, subtotaal_excl: 70060, btw: 14713, totaal_incl: 84773 },
  },
  {
    id: 'G09',
    titel: 'Familiehok op de grootste maat met alle opties, regio B, met montage',
    handberekening: [
      'Omtrek 2 × (2,4 + 1,2) = 7,2 m: 6 panelen van 120 cm = € 270,00',
      'Vloer 2,88 m² × € 32,00 = € 92,16. Dak met isolatie € 185,00, deur € 28,00, 3 nestkasten € 105,00, 2 zitstokken € 18,00',
      'Zwaar gaas 20 m × € 11,00 = € 220,00. Slot € 15,00, deuropener € 89,00, montage € 75,00. Onderdelen: € 1.097,16',
      'Maatwerktoeslag € 35,00, bezorging regio B € 69,00. Subtotaal: € 1.201,16',
      'Btw: € 252,24. Totaal: € 1.453,40',
    ],
    invoer: {
      config: ontwerp('DEMO-FAMILIE', 8, {
        coop: { w: 2400, d: 1200, h: 1400 },
        run: { w: 4000, d: 6000 },
        materials: { roof: 'insulated', mesh: 'heavy' },
        parts: { nest_boxes: 3, perches: 2 },
        extras: ['DEMO-AUTO', 'DEMO-SLOT'],
        delivery: { type: 'delivery', postal_area: 'AREA_B', mounting: true },
      }),
    },
    verwacht: { ok: true, subtotaal_excl: 120116, btw: 25224, totaal_incl: 145340 },
  },
  {
    id: 'G10',
    titel: 'Familiehok op de kleinste maat, 4 kippen, ophalen',
    handberekening: [
      'Omtrek 2 × (1,2 + 0,9) = 4,2 m: 3 panelen van 120 cm en 1 van 60 cm = € 161,00',
      'Vloer 1,08 m² × € 32,00 = € 34,56. Dak € 120,00, deur € 28,00, 2 nestkasten € 70,00, zitstok € 9,00',
      'Gaas 16 m × € 7,00 = € 112,00. Onderdelen: € 534,56. Maatwerktoeslag € 35,00. Subtotaal: € 569,56',
      'Btw: € 119,6076, afgerond € 119,61. Totaal: € 689,17',
    ],
    invoer: {
      config: ontwerp('DEMO-FAMILIE', 4, {
        coop: { w: 1200, d: 900, h: 1000 },
        run: { w: 2000, d: 6000 },
        parts: { nest_boxes: 2, perches: 1 },
        delivery: OPHALEN,
      }),
    },
    verwacht: { ok: true, subtotaal_excl: 56956, btw: 11961, totaal_incl: 68917 },
  },
  {
    id: 'G11',
    titel: 'Basisopstelling met een handmatige aanpassing van min € 50,00 met reden',
    handberekening: [
      'Subtotaal van de basis: € 502,72. Aanpassing: min € 50,00. Nieuw subtotaal: € 452,72',
      'Btw: € 95,0712, afgerond € 95,07. Totaal: € 547,79',
    ],
    invoer: {
      config: BASIS,
      options: { adjustments: [{ label: 'Korting', cents: -5000, reason: 'Kras op een wandpaneel (demo)' }] },
    },
    verwacht: { ok: true, subtotaal_excl: 45272, btw: 9507, totaal_incl: 54779 },
  },
  {
    id: 'G12',
    titel: 'Kleur op maat met een handmatige prijs van € 60,00 met reden',
    handberekening: [
      'Onderdelen van de basis: € 453,72. Kleur op maat, handmatige prijs: € 60,00. Samen: € 513,72',
      'Bezorging € 49,00. Subtotaal: € 562,72. Btw: € 118,1712, afgerond € 118,17. Totaal: € 680,89',
    ],
    invoer: {
      config: BASIS_ZONDER_PRIJS,
      options: { manual_prices: { 'DEMO-KLEUR-MAAT': { unit_cents: 6000, reason: 'Prijs nagevraagd bij de werkplaats (demo)' } } },
    },
    verwacht: { ok: true, subtotaal_excl: 56272, btw: 11817, totaal_incl: 68089 },
  },
  {
    id: 'G13',
    titel: 'Starterhok, 3 kippen, zwaar gaas en slot, ren 3 × 3 m, regio B',
    handberekening: [
      'Panelen € 161,00, vloer € 30,72, dak € 120,00, deur € 28,00, nestkast € 35,00, zitstok € 9,00',
      'Zwaar gaas 12 m × € 11,00 = € 132,00. Slot € 15,00. Onderdelen: € 530,72',
      'Bezorging regio B € 69,00. Subtotaal: € 599,72. Btw: € 125,94. Totaal: € 725,66',
    ],
    invoer: {
      config: ontwerp('DEMO-STARTER', 3, {
        run: { w: 3000, d: 3000 },
        materials: { mesh: 'heavy' },
        extras: ['DEMO-SLOT'],
        delivery: { type: 'delivery', postal_area: 'AREA_B', mounting: false },
      }),
    },
    verwacht: { ok: true, subtotaal_excl: 59972, btw: 12594, totaal_incl: 72566 },
  },
  {
    id: 'G14',
    titel: 'Starterhok 1,3 × 0,7 m (maatwerk), regio A, met montage',
    handberekening: [
      'Omtrek 2 × (1,3 + 0,7) = 4,0 m: 3 panelen van 120 cm en 1 van 60 cm = € 161,00',
      'Vloer 0,91 m² × € 32,00 = € 29,12. Dak € 120,00, deur € 28,00, nestkast € 35,00, zitstok € 9,00',
      'Gaas 11 m × € 7,00 = € 77,00. Montage € 75,00. Onderdelen: € 534,12',
      'Maatwerktoeslag € 35,00, bezorging € 49,00. Subtotaal: € 618,12',
      'Btw: € 129,8052, afgerond € 129,81. Totaal: € 747,93',
    ],
    invoer: {
      config: ontwerp('DEMO-STARTER', 2, {
        coop: { w: 1300, d: 700 },
        run: { w: 1500, d: 4000 },
        delivery: { type: 'delivery', postal_area: 'AREA_A', mounting: true },
      }),
    },
    verwacht: { ok: true, subtotaal_excl: 61812, btw: 12981, totaal_incl: 74793 },
  },
  {
    id: 'G15',
    titel: 'Familiehok 2,0 × 1,1 m (maatwerk), dak met isolatie, deuropener, ophalen',
    handberekening: [
      'Omtrek 2 × (2,0 + 1,1) = 6,2 m: 5 panelen van 120 cm en 1 van 60 cm = € 251,00',
      'Vloer 2,2 m² × € 32,00 = € 70,40. Dak met isolatie € 185,00, deur € 28,00, 2 nestkasten € 70,00, 2 zitstokken € 18,00',
      'Gaas 18 m × € 7,00 = € 126,00. Deuropener € 89,00. Onderdelen: € 837,40',
      'Maatwerktoeslag € 35,00. Subtotaal: € 872,40. Btw: € 183,20. Totaal: € 1.055,60',
    ],
    invoer: {
      config: ontwerp('DEMO-FAMILIE', 6, {
        coop: { w: 2000, d: 1100 },
        materials: { roof: 'insulated' },
        parts: { nest_boxes: 2, perches: 2 },
        extras: ['DEMO-AUTO'],
        delivery: OPHALEN,
      }),
    },
    verwacht: { ok: true, subtotaal_excl: 87240, btw: 18320, totaal_incl: 105560 },
  },
  {
    id: 'G16',
    titel: 'Familiehok, standaardmaat, 8 kippen, ren 4 × 6 m, slot, regio A, met montage',
    handberekening: [
      'Panelen € 232,00, vloer € 57,60, dak € 120,00, deur € 28,00, 3 nestkasten € 105,00, 2 zitstokken € 18,00',
      'Gaas 20 m × € 7,00 = € 140,00. Slot € 15,00, montage € 75,00. Onderdelen: € 790,60',
      'Bezorging € 49,00. Subtotaal: € 839,60. Btw: € 176,316, afgerond € 176,32. Totaal: € 1.015,92',
    ],
    invoer: {
      config: ontwerp('DEMO-FAMILIE', 8, {
        run: { w: 4000, d: 6000 },
        parts: { nest_boxes: 3, perches: 2 },
        extras: ['DEMO-SLOT'],
        delivery: { type: 'delivery', postal_area: 'AREA_A', mounting: true },
      }),
    },
    verwacht: { ok: true, subtotaal_excl: 83960, btw: 17632, totaal_incl: 101592 },
  },
  {
    id: 'G17',
    titel: 'Bezorgen zonder regio: de bezorgkosten zijn niet te bepalen',
    handberekening: ['De bezorgregio ontbreekt. Verwacht: geen totaal, met de melding dat de regio ontbreekt.'],
    invoer: { config: ontwerp('DEMO-STARTER', 2, { delivery: { type: 'delivery', postal_area: null, mounting: false } }) },
    verwacht: { ok: false, probleem: 'missing_input', veld: 'bezorgregio' },
  },
  {
    id: 'G18',
    titel: 'Starterhok, basisopstelling, ophalen',
    handberekening: [
      'Onderdelen van de basis: € 453,72. Ophalen: € 0,00. Subtotaal: € 453,72',
      'Btw: € 95,2812, afgerond € 95,28. Totaal: € 549,00',
    ],
    invoer: { config: ontwerp('DEMO-STARTER', 2, { delivery: OPHALEN }) },
    verwacht: { ok: true, subtotaal_excl: 45372, btw: 9528, totaal_incl: 54900 },
  },
]
