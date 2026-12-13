import { SYSTEM_PROMPT } from '../../src/ai/systemPrompt'
import { geminiFunctionDeclarations, type GeminiContent, type GeminiPart } from '../../src/ai/toolDefinitions'

/**
 * Kleine tussenserver tussen de Hok-Studio en Gemini (ronde 6, ADR 0001).
 *
 * - De sleutel staat alleen hier, als geheim `GEMINI_API_KEY` (wrangler secret put). Nooit in de site of de repo.
 * - De systeemprompt en de tools liggen vast in de Worker. De site stuurt alleen het gesprek. Zo is de Worker
 *   geen open doorgeefluik naar Gemini.
 * - De tools zelf draaien in de browser, met de prijs- en regelmotor. De Worker voert geen tools uit.
 * - Alleen verzoeken van de eigen site (Origin) worden doorgelaten. Dat is niet waterdicht: buiten een browser
 *   kun je de Origin namaken. Gebruik daarom een sleutel zonder betaalaccount.
 */

export interface Env {
  GEMINI_API_KEY?: string
  /** Instelbaar in wrangler.toml. */
  GEMINI_MODEL?: string
  /** Komma-gescheiden lijst, bijvoorbeeld "https://freekvanrijn.nl,http://localhost:5173". */
  ALLOWED_ORIGINS?: string
}

export const DEFAULT_MODEL = 'gemini-3.5-flash-lite'
const DEFAULT_ORIGINS = 'https://freekvanrijn.nl,http://freekvanrijn.nl,http://localhost:5173,http://localhost:4173'
const MAX_BODY_CHARS = 40_000
const MAX_CONTENTS = 40
const MAX_PARTS = 12
const PART_KEYS = new Set(['text', 'thought', 'thoughtSignature', 'functionCall', 'functionResponse'])

function json(body: unknown, status: number, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } })
}

/** Alleen tekst, tool-aanroepen en tool-antwoorden. Geen bestanden of plaatjes. Anders null. */
export function validContents(value: unknown): GeminiContent[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_CONTENTS) return null
  for (const content of value) {
    if (!content || typeof content !== 'object') return null
    const { role, parts } = content as { role?: unknown; parts?: unknown }
    if (role !== 'user' && role !== 'model') return null
    if (!Array.isArray(parts) || parts.length === 0 || parts.length > MAX_PARTS) return null
    for (const part of parts as GeminiPart[]) {
      if (!part || typeof part !== 'object') return null
      if (!Object.keys(part).every((k) => PART_KEYS.has(k))) return null
      if (part.text !== undefined && typeof part.text !== 'string') return null
    }
  }
  return value as GeminiContent[]
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get('Origin') ?? ''
    const allowed = (env.ALLOWED_ORIGINS || DEFAULT_ORIGINS).split(',').map((o) => o.trim())
    if (!allowed.includes(origin)) return json({ error: 'Deze herkomst is niet toegestaan.' }, 403)

    const cors = {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    }
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
    if (request.method !== 'POST') return json({ error: 'Alleen POST.' }, 405, cors)
    if (!env.GEMINI_API_KEY) return json({ error: 'Er is geen sleutel ingesteld.' }, 503, cors)

    const raw = await request.text()
    if (raw.length > MAX_BODY_CHARS) return json({ error: 'Het gesprek is te lang.' }, 413, cors)
    let body: unknown
    try {
      body = JSON.parse(raw)
    } catch {
      return json({ error: 'Geen geldige JSON.' }, 400, cors)
    }
    const contents = validContents((body as { contents?: unknown } | null)?.contents)
    if (!contents) return json({ error: 'Het gesprek heeft niet de goede vorm.' }, 400, cors)

    const model = env.GEMINI_MODEL || DEFAULT_MODEL
    if (!/^[\w.-]+$/.test(model)) return json({ error: 'Ongeldige modelnaam.' }, 500, cors)

    let upstream: Response
    try {
      upstream = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents,
          tools: [{ functionDeclarations: geminiFunctionDeclarations() }],
          generationConfig: { temperature: 0.2, maxOutputTokens: 1024 },
        }),
      })
    } catch {
      return json({ error: 'Gemini is niet bereikbaar.' }, 502, cors)
    }
    // De foutmelding van Google geven we niet door. De site valt bij elke fout terug op de demo-AI.
    if (!upstream.ok) return json({ error: `Gemini gaf status ${upstream.status}.` }, upstream.status === 429 ? 429 : 502, cors)

    const data = (await upstream.json().catch(() => null)) as { candidates?: { content?: GeminiContent }[] } | null
    const content = data?.candidates?.[0]?.content
    if (!content || !Array.isArray(content.parts) || content.parts.length === 0) {
      return json({ error: 'Gemini gaf een leeg antwoord.' }, 502, cors)
    }
    return json({ content: { role: 'model', parts: content.parts }, model }, 200, cors)
  },
}
