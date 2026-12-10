/**
 * AI-laag van de Hok-Studio. Alle AI loopt via de interface LLMProvider.
 * Ronde 3: alleen de demo-AI. Ronde 6: Gemini via een Cloudflare Worker, met de demo-AI als terugval.
 */
export * from './types'
export { MAX_MESSAGE_LENGTH, runChatTurn, welcomeMessage } from './chat'
export { demoProvider, emptyProfile, emptySession } from './demoProvider'
export { BLOCKED_TEXT, checkNumbers } from './guard'
export { maskPersonalData } from './privacy'
export { SYSTEM_PROMPT, SYSTEM_PROMPT_VERSION } from './systemPrompt'
export { TOOL_DEFINITIONS, designForProfile, runTool } from './tools'
