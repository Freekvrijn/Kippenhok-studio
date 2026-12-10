/** Hulpfuncties om getallen in Nederlandse tekst te vinden. Gebruikt door de demo-AI en door de controle op getallen. */

const NUMBER_WORDS: Record<string, number> = {
  een: 1,
  één: 1,
  twee: 2,
  drie: 3,
  vier: 4,
  vijf: 5,
  zes: 6,
  zeven: 7,
  acht: 8,
  negen: 9,
  tien: 10,
  elf: 11,
  twaalf: 12,
}

/** "twee kippen" wordt "2 kippen". Alleen losse woorden, zodat "eenvoudig" heel blijft. */
export function wordsToDigits(text: string): string {
  return text.replace(/(?<![\p{L}])(een|één|twee|drie|vier|vijf|zes|zeven|acht|negen|tien|elf|twaalf)(?![\p{L}])/giu, (word) =>
    String(NUMBER_WORDS[word.toLowerCase()]),
  )
}

/**
 * Leest een getal zoals het in tekst staat.
 * "1.234,56" wordt 1234.56, "2,5" wordt 2.5, "1.5" wordt 1.5 en "1.500" wordt 1500.
 */
export function parseNumber(raw: string): number {
  const text = raw.trim()
  if (text.includes(',')) return Number(text.replace(/\./g, '').replace(',', '.'))
  if (/^\d{1,3}(\.\d{3})+$/.test(text)) return Number(text.replace(/\./g, ''))
  return Number(text)
}

/** Een getal in tekst: cijfers met eventueel punten en een komma. Een komma of punt aan het eind hoort er niet bij. */
export const NUMBER_PATTERN = /\d+(?:[.,]\d+)*/g

/** Alle getallen in een tekst, als waarde. */
export function numbersIn(text: string): number[] {
  return [...text.matchAll(NUMBER_PATTERN)].map((m) => parseNumber(m[0]))
}

/** Een bedrag: "€ 608,29", "€608", "€ 50,-", "50 euro" of "50 EUR". */
export const AMOUNT_PATTERN =
  /(?:€\s*-?\s*(\d+(?:[.,]\d+)*)(?:,-)?)|(?:(\d+(?:[.,]\d+)*)(?:,-)?\s*(?:euro|eur)\b)/giu

/** Alle bedragen in een tekst, in centen, met de tekst zoals die er stond. */
export function amountsIn(text: string): { raw: string; cents: number }[] {
  return [...text.matchAll(AMOUNT_PATTERN)].map((m) => ({
    raw: m[0],
    cents: Math.round(parseNumber((m[1] ?? m[2])!) * 100),
  }))
}
