/**
 * De knop "Vraag de AI" in de configurator. De knop zet het ontwerp van de klant in het gesprek en stuurt deze
 * vaste vraag, zodat de AI weet bij welke stap de klant is. De demo-AI herkent de vraag aan het begin.
 * Gemini krijgt in de systeemprompt dezelfde zin.
 */
export function configuratorQuestion(step: number, title: string): string {
  return `Ik ben in de configurator bij stap ${step}: ${title}. Kijk je mee?`
}

export const CONFIGURATOR_QUESTION = /^ik ben in de configurator bij stap (\d+)/i
