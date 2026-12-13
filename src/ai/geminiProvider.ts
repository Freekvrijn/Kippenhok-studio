import { findModel, formatNumber } from '../core'
import { demoProvider } from './demoProvider'
import { numbersIn, wordsToDigits } from './text'
import { isToolName, type GeminiContent, type GeminiPart } from './toolDefinitions'
import { getPriceTool, runTool, validateTool, type ToolContext } from './tools'
import type { CustomerProfile, LLMProvider, ProposalCard, ProviderInput, ProviderOutput, ToolCall } from './types'

/**
 * Gemini via een eigen Cloudflare Worker (ronde 6). De sleutel staat alleen in de Worker.
 *
 * De browser stuurt het gesprek (al afgeschermd door runChatTurn) naar de Worker. De Worker voegt de systeemprompt
 * en de tools toe en vraagt Gemini om een antwoord. Wil Gemini een tool gebruiken, dan voert de browser die uit
 * met de prijs- en regelmotor, en gaat de uitkomst terug naar Gemini. Zo komt elk getal uit src/core.
 * Het eindantwoord gaat daarna door de controle op getallen in runChatTurn.
 */

export const GEMINI_LABEL = 'AI (Gemini)'

export interface GeminiProviderOptions {
  /** Adres van de Worker, bijvoorbeeld https://hok-studio-ai.<naam>.workers.dev */
  endpoint: string
  fetchFn?: typeof fetch
  /** Hoe lang één aanroep van de Worker mag duren. */
  timeoutMs?: number
  /** Hoe vaak Gemini achter elkaar tools mag aanroepen voor één antwoord. Was 5, maar live deed Gemini er soms 5 (13 december). */
  maxSteps?: number
}

const intOrNull = (v: unknown, min: number, max: number): number | null =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : null

const pick = <T>(value: T | null, fallback: T | null): T | null => (value === null ? fallback : value)

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {})

/** Maakt van wat Gemini als profiel meegeeft een geldig klantprofiel. Wat ontbreekt of niet klopt, blijft zoals het was. */
export function normalizeProfile(input: unknown, base: CustomerProfile): CustomerProfile {
  const p = obj(input)
  const animals = obj(p.animals)
  const space = obj(p.space)
  const wishes = obj(p.wishes)
  const delivery = obj(p.delivery)
  const area = typeof p.run_area_m2 === 'number' && p.run_area_m2 > 0 && p.run_area_m2 <= 100 ? p.run_area_m2 : null
  const bool = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback)
  return {
    schema_version: '1.0',
    animals: {
      count_now: pick(intOrNull(animals.count_now, 1, 50), base.animals.count_now),
      count_future: pick(intOrNull(animals.count_future, 1, 50), base.animals.count_future),
    },
    space: {
      available_w_mm: pick(intOrNull(space.available_w_mm, 500, 50_000), base.space.available_w_mm),
      available_d_mm: pick(intOrNull(space.available_d_mm, 500, 50_000), base.space.available_d_mm),
    },
    run_area_m2: pick(area, base.run_area_m2),
    wishes: {
      auto_door: bool(wishes.auto_door, base.wishes.auto_door),
      predator_safe: bool(wishes.predator_safe, base.wishes.predator_safe),
      insulated: bool(wishes.insulated, base.wishes.insulated),
      decided: true,
    },
    delivery: {
      type: delivery.type === 'delivery' || delivery.type === 'pickup' ? delivery.type : base.delivery.type,
      postal_area: delivery.postal_area === 'AREA_A' || delivery.postal_area === 'AREA_B' ? delivery.postal_area : base.delivery.postal_area,
    },
  }
}

const round = (n: number) => Math.round(n * 1000) / 1000

/** De getallen die de klant zelf schreef, en ook elk product van twee ervan ("3 bij 4" is een ren van 12 m²). */
function customerNumbers(texts: string[]): Set<number> {
  const said = new Set<number>()
  for (const text of texts) {
    const numbers = numbersIn(wordsToDigits(text))
    for (const a of numbers) {
      said.add(round(a))
      for (const b of numbers) said.add(round(a * b))
    }
  }
  return said
}

/**
 * Een aantal of maat in het profiel neemt de browser alleen over als de klant dat getal zelf noemde, in meter,
 * centimeter of millimeter. In tests maakte Gemini van "een kleine tuin" een tuin van 4 bij 3 meter en een ren van
 * 12 m², en daardoor veranderde de prijs. Zo'n verzonnen getal valt hier weg en blijft wat het was.
 */
export function keepCustomerNumbers(profile: CustomerProfile, base: CustomerProfile, texts: string[]): CustomerProfile {
  const said = customerNumbers(texts)
  const ok = (value: number | null, scales: number[] = [1]) => value === null || scales.some((s) => said.has(round(value / s)))
  const mm = [1000, 10, 1]
  const p = structuredClone(profile)
  if (!ok(p.animals.count_now)) p.animals.count_now = base.animals.count_now
  if (!ok(p.animals.count_future)) p.animals.count_future = base.animals.count_future
  if (!ok(p.space.available_w_mm, mm) || !ok(p.space.available_d_mm, mm)) p.space = { ...base.space }
  if (!ok(p.run_area_m2)) p.run_area_m2 = base.run_area_m2
  return p
}

const size = (w: number, d: number) => `${formatNumber(w / 1000)} × ${formatNumber(d / 1000)} m`

/** De kaart met het voorstel. Alle getallen komen rechtstreeks uit de prijs- en regelmotor, niet uit de AI-tekst. */
function proposalCard(ctx: ToolContext): ProposalCard | undefined {
  const config = ctx.config
  if (!config) return undefined
  const v = validateTool(ctx)
  const price = getPriceTool(ctx)
  return {
    config,
    model_name: findModel(config.model_id)?.name ?? config.model_id,
    count: config.animal_profile.count,
    coop: size(config.dimensions.coop.w, config.dimensions.coop.d),
    run: size(config.dimensions.run.w, config.dimensions.run.d),
    price: price.ok ? price.totaal_incl : null,
    price_problem: price.ok ? null : (price.problemen[0] ?? null),
    blocking: v.ok ? v.blokkades : 0,
    warnings: v.ok ? v.waarschuwingen : 0,
    welfare_set: v.ok ? (v.regelset?.naam ?? '') : '',
  }
}

function isContent(value: unknown): value is GeminiContent {
  const c = obj(value)
  return (c.role === 'model' || c.role === 'user') && Array.isArray(c.parts)
}

export function createGeminiProvider({ endpoint, fetchFn, timeoutMs = 20_000, maxSteps = 8 }: GeminiProviderOptions): LLMProvider {
  const doFetch = fetchFn ?? ((...args: Parameters<typeof fetch>) => fetch(...args))

  async function callWorker(contents: GeminiContent[]): Promise<GeminiContent> {
    const response = await doFetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents }),
      signal: AbortSignal.timeout(timeoutMs),
    })
    if (!response.ok) throw new Error(`De Worker gaf status ${response.status}`)
    const data = obj(await response.json())
    if (!isContent(data.content)) throw new Error('De Worker gaf geen bruikbaar antwoord')
    return data.content
  }

  async function reply(input: ProviderInput): Promise<ProviderOutput> {
    const ctx: ToolContext = { config: input.session.config, welfareSet: input.welfareSet, now: input.now }
    let profile = input.session.profile
    const customerTexts = [...input.history.filter((m) => m.role === 'user').map((m) => m.text), input.message]
    const toolCalls: ToolCall[] = []

    // Gemini begint het liefst met de klant. Het welkomstbericht van de assistent laten we daarom weg.
    const firstUser = input.history.findIndex((m) => m.role === 'user')
    const history = firstUser === -1 ? [] : input.history.slice(firstUser)
    const contents: GeminiContent[] = [
      ...history.map((m): GeminiContent => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.text }] })),
      { role: 'user', parts: [{ text: input.message }] },
    ]

    for (let step = 0; step < maxSteps; step += 1) {
      const content = await callWorker(contents)
      const calls = content.parts.filter((p) => p.functionCall)

      if (calls.length === 0) {
        const text = content.parts
          .filter((p) => !p.thought && typeof p.text === 'string')
          .map((p) => p.text)
          .join('')
          .trim()
        if (!text) throw new Error('Gemini gaf een leeg antwoord')
        const changed = toolCalls.some((c) => c.name === 'suggest_configuration' || c.name === 'apply_fix')
        return {
          text,
          toolCalls,
          card: changed ? proposalCard(ctx) : undefined,
          session: { ...input.session, profile, config: ctx.config, misunderstood: 0 },
          escalated: toolCalls.some((c) => c.name === 'request_human') || undefined,
        }
      }

      // Het antwoord van het model gaat ongewijzigd terug, met een eventuele thoughtSignature erin.
      contents.push(content)
      const responses: GeminiPart[] = calls.map((part) => {
        const { name, args, id } = part.functionCall!
        const withId = id ? { id } : {}
        if (!isToolName(name)) return { functionResponse: { name, response: { fout: 'Deze tool bestaat niet.' }, ...withId } }
        let toolInput: unknown = args ?? {}
        if (name === 'suggest_configuration') {
          profile = keepCustomerNumbers(normalizeProfile(obj(args).profile, profile), profile, customerTexts)
          toolInput = { profile }
        }
        const call = runTool(name, toolInput, ctx)
        toolCalls.push(call)
        return { functionResponse: { name, response: { result: call.output as Record<string, unknown> }, ...withId } }
      })
      contents.push({ role: 'user', parts: responses })
    }
    throw new Error('Gemini bleef tools aanroepen')
  }

  return { id: 'gemini', label: GEMINI_LABEL, welcome: () => demoProvider.welcome(), reply }
}

/** Probeert eerst de ene AI. Lukt dat niet, dan antwoordt de andere, en dat staat bij het bericht (R4). */
export function withFallback(primary: LLMProvider, fallback: LLMProvider): LLMProvider {
  return {
    id: primary.id,
    label: primary.label,
    welcome: () => primary.welcome(),
    async reply(input) {
      try {
        return await primary.reply(input)
      } catch {
        return { ...(await fallback.reply(input)), provider: fallback.id }
      }
    },
  }
}

/** Is er een Worker-adres ingesteld bij het bouwen, dan Gemini met de demo-AI als terugval. Anders alleen de demo-AI. */
export function chooseProvider(endpoint: unknown = import.meta.env.VITE_AI_WORKER_URL): LLMProvider {
  const url = typeof endpoint === 'string' ? endpoint.trim() : ''
  return url ? withFallback(createGeminiProvider({ endpoint: url }), demoProvider) : demoProvider
}

/** Het label bij een bericht, naar de AI die het echt schreef. */
export function providerLabel(id: LLMProvider['id'] | undefined): string {
  return id === 'gemini' ? GEMINI_LABEL : demoProvider.label
}
