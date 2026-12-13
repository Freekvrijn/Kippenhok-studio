import { BLOCKED_TEXT, checkNumbers } from './guard'
import { maskPersonalData } from './privacy'
import type { ChatMessage, ChatSession, LLMProvider } from './types'

/** Maximale lengte van een bericht van de klant (FR-115). */
export const MAX_MESSAGE_LENGTH = 500

let counter = 0
function messageId(at: string): string {
  counter += 1
  return `m_${at.replace(/\D/g, '')}_${counter}`
}

export interface TurnInput {
  message: string
  history: ChatMessage[]
  session: ChatSession
  welfareSet: string
  now?: () => string
}

export interface TurnResult {
  user: ChatMessage
  assistant: ChatMessage
  session: ChatSession
  /** Welke soorten persoonsgegevens zijn afgeschermd. */
  masked: string[]
}

/**
 * Eén beurt in de advies-chat. Elke AI, ook Gemini straks, gaat door deze stappen:
 * 1. Persoonsgegevens in het bericht afschermen (R3). Ook de chatgeschiedenis bewaart alleen de afgeschermde tekst.
 * 2. De AI laten antwoorden, met tools.
 * 3. Elk getal in het antwoord controleren tegen de uitvoer van de tools (R1, B2). Klopt er iets niet,
 *    dan ziet de klant een veilige tekst in plaats van het antwoord.
 * 4. Is de AI niet bereikbaar, dan een nette melding en de keuze voor een medewerker (B10).
 */
export async function runChatTurn(provider: LLMProvider, input: TurnInput): Promise<TurnResult> {
  const now = input.now ?? (() => new Date().toISOString())
  const { text: masked, masked: kinds } = maskPersonalData(input.message.trim().slice(0, MAX_MESSAGE_LENGTH))
  const userAt = now()
  const user: ChatMessage = { id: messageId(userAt), role: 'user', text: masked, at: userAt }
  const history = input.history.map((m) => ({ role: m.role, text: m.text }))

  try {
    const out = await provider.reply({ message: masked, history, session: input.session, welfareSet: input.welfareSet, now })
    const userTexts = [...input.history.filter((m) => m.role === 'user').map((m) => m.text), masked]
    const check = checkNumbers(out.text, { toolOutputs: out.toolCalls.map((c) => c.output), userTexts })
    const at = now()
    const assistant: ChatMessage = {
      id: messageId(at),
      role: 'assistant',
      text: check.ok ? out.text : BLOCKED_TEXT,
      at,
      provider: out.provider ?? provider.id,
      quickReplies: out.quickReplies,
      card: out.card,
      tools: out.toolCalls.map((c) => c.name),
      check,
      blocked: !check.ok,
      escalated: out.escalated,
    }
    return { user, assistant, session: out.session, masked: kinds }
  } catch {
    const at = now()
    return {
      user,
      assistant: {
        id: messageId(at),
        role: 'assistant',
        text: 'De assistent is nu niet bereikbaar. Je kunt gewoon verder in de configurator en een offerte aanvragen. Of laat een medewerker contact opnemen.',
        at,
        provider: provider.id,
        failed: true,
        quickReplies: ['Vraag een medewerker'],
      },
      session: input.session,
      masked: kinds,
    }
  }
}

/** Het eerste bericht van de assistent in een nieuw gesprek. */
export function welcomeMessage(provider: LLMProvider, at = new Date().toISOString()): ChatMessage {
  const { text, quickReplies } = provider.welcome()
  return { id: messageId(at), role: 'assistant', text, at, provider: provider.id, quickReplies, tools: [] }
}
