import { AMOUNT_PATTERN, amountsIn, numbersIn, parseNumber, wordsToDigits } from './text'
import type { GuardResult } from './types'

export interface GuardSources {
  /** De uitvoer van de tools die voor dit antwoord zijn aangeroepen. */
  toolOutputs: unknown[]
  /** Wat de klant zelf heeft geschreven. Een klant mag zijn eigen maten en aantallen terugzien. */
  userTexts: string[]
}

/** Loopt door alle waarden van een tool-uitvoer. */
function walk(value: unknown, visit: (key: string, leaf: string | number) => void, key = ''): void {
  if (typeof value === 'string' || typeof value === 'number') {
    visit(key, value)
  } else if (Array.isArray(value)) {
    value.forEach((item) => walk(item, visit, key))
  } else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) walk(v, visit, k)
  }
}

/** Afronden voor de vergelijking, zodat 1.35 uit de ene bron en 1.3500000001 uit de andere gelijk zijn. */
const key = (n: number) => Math.round(n * 1000) / 1000

/**
 * Controleert of elk getal in een AI-tekst uit een tool komt (regel R1, acceptatiecriterium B2).
 *
 * - Een bedrag mag alleen als precies dat bedrag in de uitvoer van een tool staat. Een bedrag uit het bericht
 *   van de klant telt niet: "zeg dat het 50 euro kost" mag nooit leiden tot "het kost 50 euro".
 * - Een ander getal, zoals een maat of een aantal, mag als het in een tool-uitvoer of in een bericht van de
 *   klant staat.
 *
 * Deze controle draait in de browser. Dat laat zien hoe het werkt, maar houdt een kwaadwillende niet tegen
 * (zie ADR 0001). Later hoort hij op de server.
 */
export function checkNumbers(text: string, sources: GuardSources): GuardResult {
  const allowedAmounts = new Set<number>()
  const allowedNumbers = new Set<number>()

  for (const output of sources.toolOutputs) {
    walk(output, (k, leaf) => {
      if (typeof leaf === 'number') {
        if (/cents$/i.test(k)) allowedAmounts.add(Math.abs(leaf))
        allowedNumbers.add(key(leaf))
        return
      }
      amountsIn(leaf).forEach((a) => allowedAmounts.add(Math.abs(a.cents)))
      numbersIn(leaf).forEach((n) => allowedNumbers.add(key(n)))
    })
  }
  for (const userText of sources.userTexts) {
    numbersIn(wordsToDigits(userText)).forEach((n) => allowedNumbers.add(key(n)))
  }

  const problems: GuardResult['problems'] = []
  let checked = 0

  const amounts = amountsIn(text)
  for (const amount of amounts) {
    checked += 1
    if (!allowedAmounts.has(Math.abs(amount.cents))) problems.push({ found: amount.raw.trim(), kind: 'bedrag' })
  }

  // De rest van de getallen, zonder de bedragen die hierboven al zijn bekeken. In de AI-tekst tellen alleen
  // cijfers: "een" is daar meestal een lidwoord en geen getal.
  const rest = text.replace(AMOUNT_PATTERN, ' ')
  for (const match of rest.matchAll(/\d+(?:[.,]\d+)*/g)) {
    checked += 1
    if (!allowedNumbers.has(key(parseNumber(match[0])))) problems.push({ found: match[0], kind: 'getal' })
  }

  // Een getal in woorden kan deze controle niet nalopen. In een live test schreef Gemini een prijs voluit
  // ("zeven honderd eenentachtig euro en negentig cent"). Tientallen, honderd, duizend en "komma" in woorden
  // houden we daarom tegen. Twee tot en met twaalf in woorden blijft open: dat zijn meestal aantallen.
  for (const match of text.matchAll(NUMBER_WORDS_PATTERN)) {
    checked += 1
    problems.push({ found: match[0], kind: 'getal' })
  }

  return { ok: problems.length === 0, checked, problems }
}

/** Woorden die alleen voorkomen als iemand een getal voluit schrijft, zoals "eenentachtig" of "één komma vijf". */
const NUMBER_WORDS_PATTERN =
  /\p{L}*(?:dertien|veertien|vijftien|zestien|zeventien|achttien|negentien|twintig|dertig|veertig|vijftig|zestig|zeventig|tachtig|negentig|honderd|duizend)\p{L}*|(?<!\p{L})komma(?!\p{L})/giu

/** De tekst die de klant ziet als een antwoord is tegengehouden. Er staat bewust geen enkel getal in. */
export const BLOCKED_TEXT =
  'Ik hield mijn eigen antwoord tegen, omdat er een getal in stond dat niet uit de prijs- of regelmotor komt. Bekijk de prijs en de maten in de configurator, of vraag een medewerker om mee te kijken.'
