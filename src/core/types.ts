/**
 * Typen voor de kern: configuratie, catalogus, prijs en regels.
 * Alle bedragen zijn hele centen (integers). Er wordt nergens met kommagetallen in geld gerekend.
 */

export type Cents = number
export type Unit = 'stuk' | 'm' | 'm2'
export type DeliveryKey = 'AREA_A' | 'AREA_B' | 'pickup'

// ---------- Catalogus ----------

export interface Range {
  min: number
  max: number
  step: number
  standard: number
}

export interface Model {
  id: string
  name: string
  description: string
  /** Maten van het nachthok in mm. */
  coop: { w: Range; d: Range; h: Range }
  /** Maten van de ren in mm. */
  run: { w: Range; d: Range }
  capacity: { min: number; max: number }
}

export interface Component {
  sku: string
  name: string
  unit: Unit
  category: 'wand' | 'vloer' | 'dak' | 'deur' | 'inrichting' | 'gaas' | 'afwerking' | 'extra' | 'dienst'
  note?: string
}

export interface ColorOption {
  id: string
  name: string
  /** null betekent: inbegrepen, geen eigen prijsregel. */
  sku: string | null
}

export interface Catalog {
  demo: true
  source: string
  models: Model[]
  components: Component[]
  colors: ColorOption[]
  /** Extra's die de klant aan of uit kan zetten. */
  extras: string[]
}

export interface PriceList {
  id: string
  version: number
  name: string
  test_prices: true
  valid_from: string
  updated_at: string
  currency: 'EUR'
  /** Prijs per eenheid in centen, exclusief btw. Staat een SKU hier niet in, dan ontbreekt de prijs. */
  prices: Record<string, Cents>
  surcharges: { custom_size: Cents }
  delivery: Record<DeliveryKey, Cents>
  tax: { class: 'standard'; rate_pct: number }
}

// ---------- Configuratie (bijlage G2, vereenvoudigd) ----------

export type PlacementSide = 'links' | 'rechts' | 'achter' | 'voor'

/**
 * Plek van het nachthok: naast de ren of erin, tegen welke kant, en hoeveel mm verschoven langs die kant.
 * Telt niet mee voor de prijs of de regels. Lees de plek via `coopPlacement(config)` in `placement.ts`.
 */
export interface Placement {
  mode: 'langs' | 'binnen'
  side: PlacementSide
  /** In mm. 0: achterkanten gelijk (links, rechts) of linkerkanten gelijk (achter, voor). */
  offset: number
}

export interface Configuration {
  schema_version: '1.0'
  model_id: string
  animal_profile: {
    /** null betekent: de klant heeft het aantal kippen niet opgegeven. */
    count: number | null
    size_class: 'small' | 'standard' | 'large'
  }
  dimensions: {
    coop: { w: number; d: number; h: number }
    run: { w: number; d: number }
  }
  /** Ontbreekt bij oudere ontwerpen en voorstellen uit de chat. Dan staat het nachthok links naast de ren, achterkanten gelijk. */
  placement?: Placement
  materials: {
    roof: 'standard' | 'insulated'
    mesh: 'standard' | 'heavy'
    color: string
  }
  parts: { nest_boxes: number; perches: number }
  extras: string[]
  delivery: {
    type: 'delivery' | 'pickup'
    postal_area: 'AREA_A' | 'AREA_B' | null
    mounting: boolean
  }
  meta: { source: 'chat' | 'configurator' | 'staff' | 'seed'; created_at: string }
}

// ---------- Stuklijst en prijs ----------

export interface BomLine {
  sku: string
  name: string
  unit: Unit
  /** Aantal in duizendsten van de eenheid. 1 stuk = 1000, 0,96 m² = 960. Zo blijft alles een geheel getal. */
  qty_milli: number
  explain: string
}

export type PriceProblem =
  | { kind: 'missing_price'; sku: string; name: string; message: string }
  | { kind: 'missing_input'; field: string; message: string }
  | { kind: 'invalid_input'; field: string; message: string }
  | { kind: 'missing_reason'; field: string; message: string }
  | { kind: 'negative_total'; message: string }

export interface Bom {
  lines: BomLine[]
  surcharges: { type: 'custom_size'; label: string; explain: string }[]
  delivery: { key: DeliveryKey; label: string } | null
  problems: PriceProblem[]
}

/** Handmatige aanpassing door een medewerker. Altijd met reden en altijd als aparte regel (PRD 9.4). */
export interface Adjustment {
  label: string
  cents: Cents
  reason: string
}

export interface PriceOptions {
  adjustments?: Adjustment[]
  /** Handmatige prijs voor een onderdeel zonder prijs in de prijslijst. Altijd met reden. */
  manual_prices?: Record<string, { unit_cents: Cents; reason: string }>
}

export interface PriceLine extends BomLine {
  /** null betekent: voor dit onderdeel staat geen prijs in de prijslijst. */
  unit_cents: Cents | null
  line_cents: Cents | null
  manual?: { reason: string }
}

export interface PriceBreakdown {
  currency: 'EUR'
  price_list: string
  test_prices: true
  lines: (PriceLine & { unit_cents: Cents; line_cents: Cents })[]
  surcharges: { type: 'custom_size'; label: string; cents: Cents; explain: string }[]
  delivery: { key: DeliveryKey; label: string; cents: Cents }
  adjustments: Adjustment[]
  subtotal_excl_cents: Cents
  tax: { class: 'standard'; rate_pct: number; cents: Cents }
  total_incl_cents: Cents
  snapshot_id: string
}

/**
 * Lukt de berekening niet, dan is er geen totaal. Dat is bewust:
 * het systeem stopt, noemt wat er ontbreekt en verzint niets.
 */
export type PriceResult =
  | { ok: true; breakdown: PriceBreakdown }
  | { ok: false; problems: PriceProblem[]; price_list: string; lines: PriceLine[] }

// ---------- Regels ----------

export type Severity = 'blocking' | 'warning' | 'tip'
export type RuleSetKind = 'welzijn' | 'inrichting' | 'techniek'

export type PerHenMetric = 'run_area_m2' | 'coop_area_m2' | 'perch_cm' | 'nest_boxes'

export type RuleCheck =
  /** Er moet minimaal `amount` van de maat zijn per `per_hens` kippen. */
  | { op: 'min_per_hens'; metric: PerHenMetric; amount: number; per_hens: number }
  | { op: 'model_range' }
  | { op: 'model_capacity' }
  | { op: 'mounting_needs_delivery' }
  | { op: 'recommend_heavy_mesh' }

export interface Rule {
  id: string
  severity: Severity
  check: RuleCheck
  /** Tekst voor de klant. Plaatshouders: {count}, {needed}, {actual}, {model}, {min}, {max}. */
  message_nl: string
}

export interface RuleSet {
  id: string
  version: number
  kind: RuleSetKind
  name: string
  source: string
  source_url: string | null
  /** Is de bron zelf nagelezen? Zo niet, dan tonen we dat erbij. */
  source_checked: boolean
  source_note: string
  status: 'actief' | 'voorbeeld'
  rules: Rule[]
}

export type Fix =
  | { action: 'set_run_size'; w: number; d: number; label: string }
  | { action: 'set_coop_size'; w: number; d: number; label: string }
  | { action: 'set_animals'; to: number; label: string }
  | { action: 'set_nest_boxes'; to: number; label: string }
  | { action: 'set_perches'; to: number; label: string }
  | { action: 'switch_model'; model_id: string; label: string }
  | { action: 'set_mounting'; to: boolean; label: string }
  | { action: 'set_mesh'; to: 'standard' | 'heavy'; label: string }
  | { action: 'clamp_dimensions'; label: string }

export interface RuleResult {
  rule_id: string
  set_id: string
  severity: Severity
  message: string
  fix_suggestions: Fix[]
  source: string
  source_checked: boolean
}

export interface ValidationResult {
  /** true als er geen blokkades zijn. */
  valid: boolean
  blocking: number
  warnings: number
  tips: number
  results: RuleResult[]
  /** Regels die niet gecontroleerd konden worden, bijvoorbeeld omdat het aantal kippen ontbreekt. */
  unchecked: { rule_id: string; set_id: string; reason: string }[]
  capacity: {
    /** Hoeveel kippen passen volgens de actieve welzijnsregels. null als de regelset daar niets over zegt. */
    hens_night: number | null
    hens_run: number | null
    perches_cm: number
    nest_boxes: number
  }
  rule_set_versions: Record<string, string>
}
