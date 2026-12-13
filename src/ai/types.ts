import type { Configuration } from '../core'

/**
 * De tools uit bijlage D die de klantchat gebruikt.
 * `create_inquiry` zit er bewust niet bij: een aanvraag loopt via het formulier,
 * zodat naam, e-mail en adres nooit door de AI-laag gaan (regel R3).
 * De tools voor de medewerkersassistent komen in ronde 4.
 */
export type ToolName =
  | 'search_catalog'
  | 'get_component'
  | 'get_configuration'
  | 'suggest_configuration'
  | 'validate_configuration'
  | 'apply_fix'
  | 'get_price'
  | 'search_knowledge'
  | 'request_human'

export interface ToolCall {
  name: ToolName
  input: unknown
  output: unknown
}

/**
 * Klantprofiel uit de chat (bijlage G1, vereenvoudigd).
 * Er staan bewust geen persoonsgegevens in, alleen wat nodig is voor het ontwerp (regel R3).
 */
export interface CustomerProfile {
  schema_version: '1.0'
  animals: { count_now: number | null; count_future: number | null }
  space: { available_w_mm: number | null; available_d_mm: number | null }
  /** Als de klant zelf een oppervlak voor de ren noemt, zoals in voorbeeldgesprek F2. */
  run_area_m2: number | null
  wishes: { auto_door: boolean; predator_safe: boolean; insulated: boolean; decided: boolean }
  delivery: { type: 'delivery' | 'pickup' | null; postal_area: 'AREA_A' | 'AREA_B' | null }
}

export type ProfileStep = 'count' | 'space' | 'wishes' | 'delivery'

export interface ChatSession {
  profile: CustomerProfile
  /** Vragen die de klant heeft overgeslagen ("weet ik niet"). */
  skipped: ProfileStep[]
  /** Het voorstel van dit gesprek. null zolang er nog geen voorstel is. */
  config: Configuration | null
  /** Hoe vaak de assistent de klant achter elkaar niet begreep. Na twee keer biedt hij een medewerker aan (FR-112). */
  misunderstood: number
}

/** Kaart met het voorstel in de chat. Alle getallen komen uit de tools, niet uit de AI-tekst. */
export interface ProposalCard {
  config: Configuration
  model_name: string
  count: number | null
  coop: string
  run: string
  /** Totaal inclusief btw, geschreven met formatEuro. null als de prijsmotor geen totaal geeft. */
  price: string | null
  price_problem: string | null
  blocking: number
  warnings: number
  welfare_set: string
}

/** Uitkomst van de controle op getallen in een AI-tekst. */
export interface GuardResult {
  ok: boolean
  /** Hoeveel bedragen en getallen zijn gecontroleerd. */
  checked: number
  problems: { found: string; kind: 'bedrag' | 'getal' }[]
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  at: string
  provider?: LLMProvider['id']
  quickReplies?: string[]
  card?: ProposalCard
  /** Namen van de tools die voor dit antwoord zijn gebruikt. */
  tools?: ToolName[]
  check?: GuardResult
  /** Het antwoord is tegengehouden en vervangen door een veilige tekst. */
  blocked?: boolean
  escalated?: boolean
  /** Melding als de AI niet bereikbaar was (acceptatiecriterium B10). */
  failed?: boolean
}

export interface ProviderInput {
  /** Het bericht van de klant, al afgeschermd voor persoonsgegevens. */
  message: string
  history: { role: 'user' | 'assistant'; text: string }[]
  session: ChatSession
  welfareSet: string
  now: () => string
}

export interface ProviderOutput {
  text: string
  quickReplies?: string[]
  card?: ProposalCard
  toolCalls: ToolCall[]
  session: ChatSession
  escalated?: boolean
  /** Welke AI het antwoord echt schreef, als dat een terugval was (zie withFallback). */
  provider?: LLMProvider['id']
}

/** Eén interface voor elke AI: de demo-AI, en Gemini via een Worker met de demo-AI als terugval. */
export interface LLMProvider {
  id: 'demo' | 'gemini'
  /** Label bij elke AI-tekst (regel R4). */
  label: string
  welcome(): { text: string; quickReplies: string[] }
  reply(input: ProviderInput): Promise<ProviderOutput>
}
