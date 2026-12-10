import {
  applyFix,
  catalog,
  defaultConfiguration,
  findModel,
  fitsIn,
  footprint,
  formatDate,
  formatEuro,
  formatMeters,
  formatNumber,
  priceConfiguration,
  priceList,
  priceListLabel,
  ruleSets,
  validateConfiguration,
  type Configuration,
  type Fix,
  type Model,
  type RuleResult,
} from '../core'
import type { CustomerProfile, ToolCall, ToolName } from './types'

/**
 * De tools uit bijlage D van de PRD, boven op src/core.
 * Elk bedrag en elke maat die de AI noemt, komt uit een van deze tools (regel R1). De tools zelf rekenen niets
 * uit: ze roepen de prijsmotor en de regelmotor aan en schrijven de uitkomst met dezelfde schrijfwijze als de rest
 * van de site.
 */

/** De werkruimte van een gesprek. De tools werken op het voorstel van de sessie, net als in bijlage D. */
export interface ToolContext {
  config: Configuration | null
  welfareSet: string
  now: () => string
}

const SEVERITY_NL = { blocking: 'blokkade', warning: 'waarschuwing', tip: 'tip' } as const
const WELFARE_RULES = ['ren_oppervlak_min', 'nachthok_oppervlak_min']

const size = (w: number, d: number) => `${formatNumber(w / 1000)} × ${formatNumber(d / 1000)} m`

function welfareSetInfo(id: string) {
  const set = ruleSets.find((s) => s.id === id)
  return set ? { id: `${set.id}@${set.version}`, naam: set.name, bron: set.source, bron_nagelezen: set.source_checked } : null
}

// ---------- suggest_configuration ----------

function targetCount(profile: CustomerProfile): number | null {
  const { count_now, count_future } = profile.animals
  if (count_now === null && count_future === null) return null
  return Math.max(count_now ?? 0, count_future ?? 0)
}

function roundUp(value: number, min: number, step: number): number {
  return min + Math.max(0, Math.ceil((value - min) / step)) * step
}

/** De kleinste ren binnen de grenzen van het model met minimaal dit oppervlak. Bij gelijk oppervlak de meest vierkante. */
function runForArea(areaM2: number, model: Model): { w: number; d: number } {
  const needed = Math.round(areaM2 * 1_000_000)
  const { w: rw, d: rd } = model.run
  let best: { w: number; d: number } | null = null
  for (let w = rw.min; w <= rw.max; w += rw.step) {
    const d = roundUp(Math.ceil(needed / w), rd.min, rd.step)
    if (d > rd.max) continue
    const better =
      !best || w * d < best.w * best.d || (w * d === best.w * best.d && Math.abs(w - d) < Math.abs(best.w - best.d))
    if (better) best = { w, d }
  }
  return best ?? { w: rw.max, d: rd.max }
}

/**
 * Maakt een voorlopig ontwerp uit het profiel. Vaste regels, geen vrije keuzes:
 * het kleinste model dat bij het aantal kippen past, standaardmaten, en alleen groter als de actieve
 * welzijnsregels dat vragen. Zo raadt het systeem nooit iets groters aan dan nodig (PRD 7.1).
 */
export function designForProfile(
  profile: CustomerProfile,
  count: number | null,
  welfareSet: string,
  createdAt: string,
): { config: Configuration; reasons: string[] } {
  const reasons: string[] = []
  const models = [...catalog.models].sort((a, b) => a.capacity.max - b.capacity.max)
  const model = (count === null ? models[0] : (models.find((m) => m.capacity.max >= count) ?? models.at(-1)))!
  reasons.push(
    count === null
      ? `Het ${model.name} als begin, omdat het aantal kippen nog niet bekend is.`
      : `Het ${model.name} is het kleinste model voor ${count} kippen.`,
  )

  let config = defaultConfiguration(model.id, count, catalog, createdAt)
  config.meta.source = 'chat'

  if (profile.wishes.auto_door) config.extras.push('DEMO-AUTO')
  if (profile.wishes.predator_safe) {
    config.materials.mesh = 'heavy'
    config.extras.push('DEMO-SLOT')
    reasons.push('Zwaar gaas en een roofdierveilig slot, omdat je bescherming tegen roofdieren wilt.')
  }
  if (profile.wishes.insulated) config.materials.roof = 'insulated'
  if (profile.delivery.type === 'pickup') {
    config.delivery = { type: 'pickup', postal_area: null, mounting: false }
  } else if (profile.delivery.postal_area) {
    config.delivery = { type: 'delivery', postal_area: profile.delivery.postal_area, mounting: false }
  }

  const fixable = profile.run_area_m2 === null ? WELFARE_RULES : ['nachthok_oppervlak_min']
  if (profile.run_area_m2 !== null) {
    config.dimensions.run = runForArea(profile.run_area_m2, model)
    reasons.push('De ren is zo groot als je zelf aangaf.')
  }
  for (let i = 0; i < 3; i += 1) {
    const result = validateConfiguration(config, { welfareSet })
    const fix = result.results
      .filter((r) => r.severity === 'blocking' && fixable.includes(r.rule_id))
      .flatMap((r) => r.fix_suggestions.filter((f) => f.action !== 'set_animals').slice(0, 1))[0]
    if (!fix) break
    config = applyFix(config, fix)
    reasons.push(`${fix.label}, zodat het past bij de richtlijn.`)
  }
  return { config, reasons }
}

export function suggestConfiguration(profile: CustomerProfile, ctx: ToolContext) {
  const count = targetCount(profile)
  const { config, reasons } = designForProfile(profile, count, ctx.welfareSet, ctx.now())
  ctx.config = config

  const { available_w_mm: sw, available_d_mm: sd } = profile.space
  const space = sw && sd ? { w: sw, d: sd } : null
  const outer = footprint(config)
  const fits = space ? fitsIn(outer, space) : null

  let alternative: { kippen: number; buitenmaat: string } | null = null
  const { count_now } = profile.animals
  if (fits === false && space && count_now !== null && count !== null && count_now < count) {
    const alt = designForProfile(profile, count_now, ctx.welfareSet, ctx.now()).config
    const altOuter = footprint(alt)
    if (fitsIn(altOuter, space)) alternative = { kippen: count_now, buitenmaat: size(altOuter.w, altOuter.d) }
  }

  const model = findModel(config.model_id)!
  const { coop, run } = config.dimensions
  return {
    model_id: model.id,
    model_naam: model.name,
    kippen: config.animal_profile.count,
    nachthok: size(coop.w, coop.d),
    nachthok_hoogte: formatMeters(coop.h),
    ren: size(run.w, run.d),
    ren_oppervlak_m2: formatNumber((run.w * run.d) / 1_000_000),
    buitenmaat: size(outer.w, outer.d),
    ruimte: space ? size(space.w, space.d) : null,
    past_in_ruimte: fits,
    alternatief: alternative,
    nestkasten: config.parts.nest_boxes,
    zitstokken: config.parts.perches,
    extras: config.extras.map((sku) => catalog.components.find((c) => c.sku === sku)?.name ?? sku),
    uitleg: reasons,
  }
}

// ---------- validate_configuration en apply_fix ----------

function describeResult(r: RuleResult) {
  return {
    regel: r.rule_id,
    niveau: SEVERITY_NL[r.severity],
    melding: r.message,
    bron: r.source,
    bron_nagelezen: r.source_checked,
    herstel: r.fix_suggestions.map((f) => f.label),
  }
}

export function validateTool(ctx: ToolContext) {
  if (!ctx.config) return { ok: false as const, reden: 'Er is nog geen ontwerp.' }
  const result = validateConfiguration(ctx.config, { welfareSet: ctx.welfareSet })
  return {
    ok: true as const,
    geldig: result.valid,
    blokkades: result.blocking,
    waarschuwingen: result.warnings,
    tips: result.tips,
    meldingen: result.results.map(describeResult),
    niet_gecontroleerd: result.unchecked.map((u) => ({ regel: u.rule_id, reden: u.reason })),
    regelset: welfareSetInfo(ctx.welfareSet),
  }
}

/** Alle herstelvoorstellen bij het huidige ontwerp, met de regel erbij. */
export function currentFixes(ctx: ToolContext): { rule_id: string; fix_index: number; fix: Fix }[] {
  if (!ctx.config) return []
  return validateConfiguration(ctx.config, { welfareSet: ctx.welfareSet }).results.flatMap((r) =>
    r.fix_suggestions.map((fix, fix_index) => ({ rule_id: r.rule_id, fix_index, fix })),
  )
}

export function applyFixTool(input: { rule_id: string; fix_index: number }, ctx: ToolContext) {
  const found = currentFixes(ctx).find((f) => f.rule_id === input.rule_id && f.fix_index === input.fix_index)
  if (!ctx.config || !found) return { ok: false as const, reden: 'Dit herstelvoorstel hoort niet bij het huidige ontwerp.' }
  ctx.config = applyFix(ctx.config, found.fix)
  return { ok: true as const, toegepast: found.fix.label }
}

// ---------- get_price ----------

/** De enige bron voor bedragen in de chat. Roept dezelfde prijsmotor aan als de configurator en de offerte. */
export function getPriceTool(ctx: ToolContext) {
  const label = priceListLabel(priceList)
  const common = { prijslijst: label, testprijzen: true, bijgewerkt: formatDate(priceList.updated_at) }
  if (!ctx.config) return { ok: false as const, problemen: ['Er is nog geen ontwerp.'], ...common }
  const result = priceConfiguration(ctx.config)
  if (!result.ok) return { ok: false as const, problemen: result.problems.map((p) => p.message), ...common }
  const b = result.breakdown
  return {
    ok: true as const,
    soort: 'indicatieprijs',
    totaal_incl: formatEuro(b.total_incl_cents),
    total_incl_cents: b.total_incl_cents,
    subtotaal_excl: formatEuro(b.subtotal_excl_cents),
    subtotal_excl_cents: b.subtotal_excl_cents,
    btw: formatEuro(b.tax.cents),
    btw_pct: b.tax.rate_pct,
    snapshot: b.snapshot_id,
    ...common,
  }
}

// ---------- catalogus, kennisbank en doorverwijzen ----------

export function searchCatalog(input: { query: string; category?: string; max_results?: number }) {
  const q = input.query.toLowerCase()
  const models = catalog.models
    .filter((m) => `${m.name} ${m.description}`.toLowerCase().includes(q))
    .map((m) => ({ id: m.id, naam: m.name, uitleg: m.description }))
  const components = catalog.components
    .filter((c) => (!input.category || c.category === input.category) && `${c.name} ${c.sku}`.toLowerCase().includes(q))
    .map((c) => ({ id: c.sku, naam: c.name, soort: c.category }))
  return { resultaten: [...models, ...components].slice(0, Math.min(input.max_results ?? 10, 20)) }
}

export function getComponent(input: { component_id: string }) {
  const c = catalog.components.find((x) => x.sku === input.component_id)
  if (!c) return { ok: false as const, reden: 'Dit onderdeel staat niet in de catalogus.' }
  const cents = priceList.prices[c.sku]
  return {
    ok: true as const,
    id: c.sku,
    naam: c.name,
    eenheid: c.unit,
    soort: c.category,
    testprijs_excl: cents === undefined ? null : formatEuro(cents),
    prijs_ontbreekt: cents === undefined,
  }
}

/** De kennisbank van de demo bestaat alleen uit de regelsets met hun nagelezen bron. */
export function searchKnowledge(input: { query: string; max_results?: number }) {
  const words = input.query.toLowerCase().split(/\s+/).filter((w) => w.length > 2)
  const fragments = ruleSets
    .filter((s) => words.length === 0 || words.some((w) => `${s.name} ${s.source} ${s.source_note}`.toLowerCase().includes(w)))
    .map((s) => ({ titel: s.name, tekst: s.source_note, bron: s.source, link: s.source_url, nagelezen: s.source_checked }))
  return { fragmenten: fragments.slice(0, Math.min(input.max_results ?? 4, 8)) }
}

export function requestHuman(input: { reason: string; summary?: string }) {
  return {
    ok: true as const,
    demo: true,
    reden: input.reason,
    melding: 'In deze demo wordt niets verstuurd. Het verzoek staat in het logboek van de demo.',
  }
}

// ---------- uitvoeren ----------

/** Voert een tool uit en geeft de aanroep terug, met invoer en uitvoer. Zo is achteraf te zien waar elk getal vandaan komt. */
export function runTool(name: ToolName, input: unknown, ctx: ToolContext): ToolCall {
  const args = (input ?? {}) as Record<string, unknown>
  let output: unknown
  switch (name) {
    case 'suggest_configuration':
      output = suggestConfiguration(args.profile as CustomerProfile, ctx)
      break
    case 'validate_configuration':
      output = validateTool(ctx)
      break
    case 'apply_fix':
      output = applyFixTool(args as { rule_id: string; fix_index: number }, ctx)
      break
    case 'get_price':
      output = getPriceTool(ctx)
      break
    case 'search_catalog':
      output = searchCatalog(args as { query: string })
      break
    case 'get_component':
      output = getComponent(args as { component_id: string })
      break
    case 'search_knowledge':
      output = searchKnowledge(args as { query: string })
      break
    case 'request_human':
      output = requestHuman(args as { reason: string })
      break
  }
  return { name, input, output }
}

/**
 * Beschrijving van de tools voor een taalmodel dat zelf tools aanroept (ronde 6, Gemini).
 * Afgeleid van bijlage D. De tools werken op het ontwerp van de sessie, daarom is er geen configuration_id nodig.
 */
export const TOOL_DEFINITIONS: { name: ToolName; description: string; parameters: Record<string, unknown> }[] = [
  {
    name: 'search_catalog',
    description: 'Zoek onderdelen en modellen in de catalogus.',
    parameters: {
      type: 'object',
      properties: { query: { type: 'string' }, category: { type: 'string' }, max_results: { type: 'integer', maximum: 20 } },
      required: ['query'],
    },
  },
  {
    name: 'get_component',
    description: 'Haal details van één onderdeel op, met de testprijs exclusief btw.',
    parameters: { type: 'object', properties: { component_id: { type: 'string' } }, required: ['component_id'] },
  },
  {
    name: 'suggest_configuration',
    description: 'Maak een voorlopig ontwerp op basis van het klantprofiel. Gebruikt vaste regels, geen vrije prijzen.',
    parameters: { type: 'object', properties: { profile: { type: 'object' } }, required: ['profile'] },
  },
  {
    name: 'validate_configuration',
    description: 'Controleer het ontwerp van de sessie met de actieve regelsets. Geeft blokkades, waarschuwingen, tips en herstelvoorstellen.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'apply_fix',
    description: 'Pas een herstelvoorstel toe op het ontwerp van de sessie.',
    parameters: {
      type: 'object',
      properties: { rule_id: { type: 'string' }, fix_index: { type: 'integer' } },
      required: ['rule_id', 'fix_index'],
    },
  },
  {
    name: 'get_price',
    description: 'Bereken de prijs van het ontwerp van de sessie met de prijsmotor. De enige bron voor bedragen.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'search_knowledge',
    description: 'Zoek in de kennisbank (regelsets voor dierenwelzijn met hun bron).',
    parameters: {
      type: 'object',
      properties: { query: { type: 'string' }, max_results: { type: 'integer', maximum: 8 } },
      required: ['query'],
    },
  },
  {
    name: 'request_human',
    description: 'Zet het gesprek door naar een medewerker met een korte samenvatting en reden.',
    parameters: {
      type: 'object',
      properties: { reason: { type: 'string' }, summary: { type: 'string' } },
      required: ['reason'],
    },
  },
]
