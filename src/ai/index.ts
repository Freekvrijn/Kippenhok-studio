/**
 * AI-laag van de Hok-Studio. Alle AI loopt via de interface LLMProvider en door runChatTurn.
 * De demo-AI is de basis. Is er bij het bouwen een Worker-adres ingesteld, dan Gemini met de demo-AI als terugval.
 */
export * from './types'
export { MAX_MESSAGE_LENGTH, runChatTurn, welcomeMessage } from './chat'
export { CONFIGURATOR_QUESTION, configuratorQuestion } from './configurator'
export { demoProvider, emptyProfile, emptySession } from './demoProvider'
export { BLOCKED_TEXT, checkNumbers } from './guard'
export { maskPersonalData } from './privacy'
export { SYSTEM_PROMPT, SYSTEM_PROMPT_VERSION } from './systemPrompt'
export { TOOL_DEFINITIONS, designForProfile, runTool } from './tools'
export {
  GEMINI_LABEL,
  chooseProvider,
  createGeminiProvider,
  keepCustomerNumbers,
  normalizeProfile,
  providerLabel,
  withFallback,
} from './geminiProvider'
export { geminiFunctionDeclarations, isToolName, type GeminiContent, type GeminiPart } from './toolDefinitions'
