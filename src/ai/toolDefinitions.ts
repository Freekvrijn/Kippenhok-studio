import type { ToolName } from './types'

/**
 * Beschrijving van de tools voor een taalmodel dat zelf tools aanroept (ronde 6, Gemini). Afgeleid van bijlage D.
 * De tools werken op het ontwerp van de sessie, daarom is er geen configuration_id nodig.
 *
 * Dit bestand importeert niets uit src/core, zodat de Cloudflare Worker het kan gebruiken zonder de hele kern mee
 * te nemen. De tools zelf draaien in de browser (src/ai/tools.ts), niet in de Worker.
 */

export interface ToolDefinition {
  name: ToolName
  description: string
  parameters: Record<string, unknown>
}

/** Het klantprofiel zoals de AI het aan suggest_configuration geeft (bijlage G1, zonder persoonsgegevens). */
const PROFILE_SCHEMA = {
  type: 'object',
  description: 'Wat de klant heeft verteld. Laat weg wat je niet weet. Nooit naam, e-mail, telefoon of adres.',
  properties: {
    animals: {
      type: 'object',
      properties: {
        count_now: { type: 'integer', description: 'Aantal kippen nu' },
        count_future: { type: 'integer', description: 'Aantal kippen later, als de klant dat noemt' },
      },
    },
    space: {
      type: 'object',
      properties: {
        available_w_mm: { type: 'integer', description: 'Beschikbare breedte in millimeters (3 meter is 3000)' },
        available_d_mm: { type: 'integer', description: 'Beschikbare diepte in millimeters' },
      },
    },
    run_area_m2: { type: 'number', description: 'Oppervlak van de ren in m², alleen als de klant dat zelf noemt' },
    wishes: {
      type: 'object',
      properties: {
        auto_door: { type: 'boolean', description: 'Automatische deuropener' },
        predator_safe: { type: 'boolean', description: 'Extra veilig tegen vos of marter' },
        insulated: { type: 'boolean', description: 'Dak met isolatie' },
      },
    },
    delivery: {
      type: 'object',
      properties: {
        type: { type: 'string', enum: ['delivery', 'pickup'], description: 'Bezorgen of zelf ophalen' },
        postal_area: { type: 'string', enum: ['AREA_A', 'AREA_B'], description: 'Verzonnen bezorgregio A of B' },
      },
    },
  },
}

export const TOOL_DEFINITIONS: ToolDefinition[] = [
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
    name: 'get_configuration',
    description:
      "Lees het ontwerp van de sessie: model, aantal kippen, maten, plek van het nachthok, dak, gaas, kleur, nestkasten, zitstokken, extra's en bezorging. Verandert niets.",
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'suggest_configuration',
    description:
      'Maak een voorlopig ontwerp op basis van het klantprofiel. Gebruikt vaste regels, geen vrije prijzen. Het ontwerp wordt het ontwerp van de sessie.',
    parameters: { type: 'object', properties: { profile: PROFILE_SCHEMA }, required: ['profile'] },
  },
  {
    name: 'validate_configuration',
    description:
      'Controleer het ontwerp van de sessie met de actieve regelsets. Geeft blokkades, waarschuwingen, tips en herstelvoorstellen.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'apply_fix',
    description: 'Pas een herstelvoorstel uit validate_configuration toe op het ontwerp van de sessie.',
    parameters: {
      type: 'object',
      properties: { rule_id: { type: 'string' }, fix_index: { type: 'integer' } },
      required: ['rule_id', 'fix_index'],
    },
  },
  {
    name: 'get_price',
    description:
      'Bereken de prijs van het ontwerp van de sessie met de prijsmotor. De enige bron voor bedragen. Met budget_eur zegt hij ook of het totaal binnen het budget valt.',
    parameters: {
      type: 'object',
      properties: {
        budget_eur: {
          type: 'number',
          description: 'Budget van de klant in euro, inclusief btw. Alleen als de klant zelf een budget noemt.',
        },
      },
    },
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

export const TOOL_NAMES: readonly ToolName[] = TOOL_DEFINITIONS.map((t) => t.name)

export function isToolName(name: unknown): name is ToolName {
  return typeof name === 'string' && (TOOL_NAMES as readonly string[]).includes(name)
}

// ---------- Gemini ----------

/** Eén deel van een bericht in de Gemini-API. `thoughtSignature` moet ongewijzigd terug naar het model. */
export interface GeminiPart {
  text?: string
  thought?: boolean
  thoughtSignature?: string
  functionCall?: { name: string; args?: Record<string, unknown>; id?: string }
  functionResponse?: { name: string; response: Record<string, unknown>; id?: string }
}

export interface GeminiContent {
  role: 'user' | 'model'
  parts: GeminiPart[]
}

/** Gemini kent een deel van OpenAPI. Andere sleutels, zoals `maximum`, laten we weg. */
const SCHEMA_KEYS = new Set(['type', 'description', 'properties', 'required', 'items', 'enum', 'format'])

function cleanSchema(schema: unknown): unknown {
  if (Array.isArray(schema)) return schema.map(cleanSchema)
  if (!schema || typeof schema !== 'object') return schema
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(schema)) {
    if (!SCHEMA_KEYS.has(key)) continue
    if (key === 'properties' && value && typeof value === 'object') {
      out.properties = Object.fromEntries(Object.entries(value).map(([k, v]) => [k, cleanSchema(v)]))
    } else {
      out[key] = key === 'items' ? cleanSchema(value) : value
    }
  }
  return out
}

/**
 * De tools in het formaat van Gemini (`functionDeclarations`). Een tool zonder invoer krijgt geen `parameters`,
 * want een object zonder eigenschappen wordt niet altijd geaccepteerd.
 */
export function geminiFunctionDeclarations(): { name: string; description: string; parameters?: unknown }[] {
  return TOOL_DEFINITIONS.map(({ name, description, parameters }) => {
    const props = (parameters as { properties?: Record<string, unknown> }).properties ?? {}
    return Object.keys(props).length === 0 ? { name, description } : { name, description, parameters: cleanSchema(parameters) }
  })
}
