import { findModel, hasValidCount } from './config'
import { DEFAULT_WELFARE_SET, catalog as defaultCatalog, ruleSets as defaultRuleSets } from './data'
import { formatNumber } from './money'
import type {
  Catalog,
  Configuration,
  Fix,
  Model,
  PerHenMetric,
  Range,
  Rule,
  RuleResult,
  RuleSet,
  Severity,
  ValidationResult,
} from './types'

export interface ValidateOptions {
  /** Welke welzijnsregelset is actief. Er is er altijd één tegelijk actief. */
  welfareSet?: string
  catalog?: Catalog
  ruleSets?: RuleSet[]
}

const SEVERITY_ORDER: Record<Severity, number> = { blocking: 0, warning: 1, tip: 2 }

/** Hoeveel basiseenheden gaan er in de eenheid van de regel? Oppervlak rekent in mm², de regel in m². */
const METRIC_FACTOR: Record<PerHenMetric, number> = {
  run_area_m2: 1_000_000,
  coop_area_m2: 1_000_000,
  perch_cm: 1,
  nest_boxes: 1,
}

function metricValue(metric: PerHenMetric, config: Configuration): number {
  const { coop, run } = config.dimensions
  switch (metric) {
    case 'run_area_m2':
      return run.w * run.d
    case 'coop_area_m2':
      return coop.w * coop.d
    case 'perch_cm':
      return config.parts.perches * 100
    case 'nest_boxes':
      return config.parts.nest_boxes
  }
}

function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match))
}

function roundUpToStep(value: number, range: Range): number {
  const steps = Math.ceil((value - range.min) / range.step)
  return range.min + Math.max(0, steps) * range.step
}

function clampToRange(value: number, range: Range): number {
  const clamped = Math.min(range.max, Math.max(range.min, value))
  const snapped = range.min + Math.round((clamped - range.min) / range.step) * range.step
  return Math.min(range.max, snapped)
}

function inRange(value: number, range: Range): boolean {
  return value >= range.min && value <= range.max && (value - range.min) % range.step === 0
}

/** Zoekt de kleinste vergroting die genoeg oppervlak geeft: eerst alleen dieper, anders ook breder. */
function growArea(
  current: { w: number; d: number },
  ranges: { w: Range; d: Range },
  neededMm2: number,
): { w: number; d: number } | null {
  for (let w = Math.max(current.w, ranges.w.min); w <= ranges.w.max; w += ranges.w.step) {
    const d = Math.max(current.d, roundUpToStep(Math.ceil(neededMm2 / w), ranges.d))
    if (d <= ranges.d.max) return { w, d }
  }
  return null
}

function sizeLabel(what: string, current: { w: number; d: number }, next: { w: number; d: number }): string {
  if (next.w === current.w) return `Maak ${what} ${formatNumber((next.d - current.d) / 10)} cm dieper`
  return `Maak ${what} ${formatNumber(next.w / 1000)} × ${formatNumber(next.d / 1000)} m`
}

function perHensFixes(
  rule: Extract<Rule['check'], { op: 'min_per_hens' }>,
  config: Configuration,
  count: number,
  model: Model,
  catalog: Catalog,
): Fix[] {
  const fixes: Fix[] = []
  const factor = METRIC_FACTOR[rule.metric]
  const actual = metricValue(rule.metric, config)
  const needed = Math.ceil((count * rule.amount * factor) / rule.per_hens)

  if (rule.metric === 'run_area_m2') {
    const next = growArea(config.dimensions.run, model.run, needed)
    if (next) fixes.push({ action: 'set_run_size', ...next, label: sizeLabel('de ren', config.dimensions.run, next) })
  }
  if (rule.metric === 'coop_area_m2') {
    const next = growArea(config.dimensions.coop, model.coop, needed)
    if (next) {
      fixes.push({ action: 'set_coop_size', ...next, label: sizeLabel('het nachthok', config.dimensions.coop, next) })
    } else {
      const bigger = catalog.models.find((m) => m.id !== model.id && m.coop.w.max * m.coop.d.max >= needed)
      if (bigger) fixes.push({ action: 'switch_model', model_id: bigger.id, label: `Kies het ${bigger.name}` })
    }
  }
  if (rule.metric === 'nest_boxes') {
    fixes.push({ action: 'set_nest_boxes', to: needed, label: `Kies ${needed} nestkasten` })
  }
  if (rule.metric === 'perch_cm') {
    const perches = Math.ceil(needed / 100)
    fixes.push({ action: 'set_perches', to: perches, label: `Kies ${perches} zitstokken` })
  }

  const maxHens = Math.floor((actual * rule.per_hens) / (rule.amount * factor))
  if ((rule.metric === 'run_area_m2' || rule.metric === 'coop_area_m2') && maxHens >= 1 && maxHens < count) {
    fixes.push({ action: 'set_animals', to: maxHens, label: `Kies voor maximaal ${maxHens} ${maxHens === 1 ? 'kip' : 'kippen'}` })
  }
  return fixes
}

function neededAndActual(
  rule: Extract<Rule['check'], { op: 'min_per_hens' }>,
  config: Configuration,
  count: number,
): { needed: string; actual: string } {
  const factor = METRIC_FACTOR[rule.metric]
  const actual = metricValue(rule.metric, config)
  const isArea = factor > 1
  const needed = (count * rule.amount) / rule.per_hens
  return {
    needed: formatNumber(isArea ? needed : Math.ceil(needed)),
    actual: formatNumber(isArea ? actual / factor : actual),
  }
}

/**
 * Controleert een ontwerp met de actieve regelsets (PRD hoofdstuk 8).
 * De regels staan als gegevens in regelsets.json. Deze functie voert geen vrije code uit de regels uit.
 * Dezelfde invoer geeft altijd dezelfde uitkomst.
 */
export function validateConfiguration(config: Configuration, options: ValidateOptions = {}): ValidationResult {
  const catalog = options.catalog ?? defaultCatalog
  const allSets = options.ruleSets ?? defaultRuleSets
  const welfareId = options.welfareSet ?? DEFAULT_WELFARE_SET
  const activeSets = allSets.filter((set) => (set.kind === 'welzijn' ? set.id === welfareId : set.status === 'actief'))

  const results: RuleResult[] = []
  const unchecked: ValidationResult['unchecked'] = []
  const model = findModel(config.model_id, catalog)
  const countKnown = hasValidCount(config)
  const count = countKnown ? config.animal_profile.count : 0

  if (!countKnown) {
    results.push({
      rule_id: 'aantal_kippen_ontbreekt',
      set_id: 'volledigheid',
      severity: 'blocking',
      message: 'Het aantal kippen ontbreekt. Daardoor is niet gecontroleerd of het hok groot genoeg is.',
      fix_suggestions: [],
      source: 'Controle op volledigheid',
      source_checked: true,
    })
  }
  if (!model) {
    results.push({
      rule_id: 'model_onbekend',
      set_id: 'volledigheid',
      severity: 'blocking',
      message: `Het model "${config.model_id}" staat niet in de catalogus.`,
      fix_suggestions: [],
      source: 'Controle op volledigheid',
      source_checked: true,
    })
  }

  for (const set of activeSets) {
    for (const rule of set.rules) {
      const base = { rule_id: rule.id, set_id: set.id, severity: rule.severity, source: set.source, source_checked: set.source_checked }
      const push = (values: Record<string, string | number>, fixes: Fix[]) =>
        results.push({ ...base, message: fill(rule.message_nl, values), fix_suggestions: fixes })
      const { check } = rule

      if (!model) {
        unchecked.push({ rule_id: rule.id, set_id: set.id, reason: 'Het model is onbekend.' })
        continue
      }

      if (check.op === 'min_per_hens' || check.op === 'model_capacity') {
        if (!countKnown) {
          unchecked.push({ rule_id: rule.id, set_id: set.id, reason: 'Het aantal kippen ontbreekt.' })
          continue
        }
      }

      if (check.op === 'min_per_hens') {
        const actual = metricValue(check.metric, config)
        const ok = actual * check.per_hens >= count * check.amount * METRIC_FACTOR[check.metric]
        if (!ok) push({ count, ...neededAndActual(check, config, count) }, perHensFixes(check, config, count, model, catalog))
      } else if (check.op === 'model_capacity') {
        if (count < model.capacity.min || count > model.capacity.max) {
          const other = catalog.models.find((m) => m.id !== model.id && count >= m.capacity.min && count <= m.capacity.max)
          push(
            { count, model: model.name, min: model.capacity.min, max: model.capacity.max },
            other ? [{ action: 'switch_model', model_id: other.id, label: `Kies het ${other.name}` }] : [],
          )
        }
      } else if (check.op === 'model_range') {
        const { coop, run } = config.dimensions
        const ok =
          inRange(coop.w, model.coop.w) &&
          inRange(coop.d, model.coop.d) &&
          inRange(coop.h, model.coop.h) &&
          inRange(run.w, model.run.w) &&
          inRange(run.d, model.run.d)
        if (!ok) push({ model: model.name }, [{ action: 'clamp_dimensions', label: 'Zet de maten terug binnen de grenzen' }])
      } else if (check.op === 'mounting_needs_delivery') {
        if (config.delivery.mounting && config.delivery.type === 'pickup') {
          push({}, [{ action: 'set_mounting', to: false, label: 'Zet montage uit' }])
        }
      } else if (check.op === 'recommend_heavy_mesh') {
        if (config.materials.mesh !== 'heavy') push({}, [{ action: 'set_mesh', to: 'heavy', label: 'Kies zwaar gaas' }])
      }
    }
  }

  results.sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity])

  const welfare = activeSets.find((set) => set.kind === 'welzijn')
  const hensFor = (metric: PerHenMetric): number | null => {
    const rule = welfare?.rules.find((r) => r.check.op === 'min_per_hens' && r.check.metric === metric && r.severity !== 'tip')
    if (!rule || rule.check.op !== 'min_per_hens') return null
    return Math.floor((metricValue(metric, config) * rule.check.per_hens) / (rule.check.amount * METRIC_FACTOR[metric]))
  }

  const blocking = results.filter((r) => r.severity === 'blocking').length
  return {
    valid: blocking === 0,
    blocking,
    warnings: results.filter((r) => r.severity === 'warning').length,
    tips: results.filter((r) => r.severity === 'tip').length,
    results,
    unchecked,
    capacity: {
      hens_night: hensFor('coop_area_m2'),
      hens_run: hensFor('run_area_m2'),
      perches_cm: config.parts.perches * 100,
      nest_boxes: config.parts.nest_boxes,
    },
    rule_set_versions: Object.fromEntries(activeSets.map((set) => [set.kind, `${set.id}@${set.version}`])),
  }
}

/** Past een herstelsuggestie toe en geeft een nieuw ontwerp terug. Het oude ontwerp blijft ongewijzigd. */
export function applyFix(config: Configuration, fix: Fix, catalog: Catalog = defaultCatalog): Configuration {
  const next: Configuration = structuredClone(config)
  switch (fix.action) {
    case 'set_run_size':
      next.dimensions.run = { w: fix.w, d: fix.d }
      break
    case 'set_coop_size':
      next.dimensions.coop = { ...next.dimensions.coop, w: fix.w, d: fix.d }
      break
    case 'set_animals':
      next.animal_profile.count = fix.to
      break
    case 'set_nest_boxes':
      next.parts.nest_boxes = fix.to
      break
    case 'set_perches':
      next.parts.perches = fix.to
      break
    case 'set_mounting':
      next.delivery.mounting = fix.to
      break
    case 'set_mesh':
      next.materials.mesh = fix.to
      break
    case 'switch_model':
    case 'clamp_dimensions': {
      const model = findModel(fix.action === 'switch_model' ? fix.model_id : next.model_id, catalog)
      if (!model) break
      next.model_id = model.id
      const { coop, run } = next.dimensions
      next.dimensions = {
        coop: {
          w: clampToRange(coop.w, model.coop.w),
          d: clampToRange(coop.d, model.coop.d),
          h: clampToRange(coop.h, model.coop.h),
        },
        run: { w: clampToRange(run.w, model.run.w), d: clampToRange(run.d, model.run.d) },
      }
      break
    }
  }
  return next
}
