/**
 * Afscherming van persoonsgegevens voordat een bericht naar de AI gaat (PRD 12.3, regel R3).
 * De demo-AI draait in de browser, maar de stap zit er al in, zodat Gemini in ronde 6 alleen de afgeschermde
 * tekst krijgt. Namen herkent deze eenvoudige versie niet. Daarom vraagt de chat er ook niet om.
 */

const PATTERNS: { code: string; pattern: RegExp }[] = [
  { code: '[E-MAIL]', pattern: /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g },
  { code: '[TELEFOON]', pattern: /(?:\+31|0031|\b0)(?:[\s-]?\d){9}\b/g },
  // Nederlandse postcode. Hoofdletters, zodat "2000 mm" geen postcode wordt.
  { code: '[POSTCODE]', pattern: /\b[1-9]\d{3}\s?(?!SA|SD|SS)[A-Z]{2}\b/g },
]

export function maskPersonalData(text: string): { text: string; masked: string[] } {
  const masked: string[] = []
  let result = text
  for (const { code, pattern } of PATTERNS) {
    result = result.replace(pattern, () => {
      masked.push(code)
      return code
    })
  }
  return { text: result, masked }
}
