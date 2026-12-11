const GEEN_TEKST = new Set(['radio', 'checkbox', 'button', 'submit', 'reset', 'range', 'color'])

/**
 * Typt iemand in een veld? Dan laten we sneltoetsen zoals Ctrl+Z en Delete aan de browser.
 * Een keuzerondje of vinkje telt niet als typen: daar werkt ongedaan maken van de studio gewoon.
 */
export function typtInVeld(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true
  return target instanceof HTMLInputElement && !GEEN_TEKST.has(target.type)
}
