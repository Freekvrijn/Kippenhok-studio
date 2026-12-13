import { findModel, formatNumber, type Configuration } from '../core'
import { CONFIGURATOR_QUESTION } from './configurator'
import { parseNumber, wordsToDigits } from './text'
import { currentFixes, getPriceTool, runTool, suggestConfiguration, validateTool, type ToolContext } from './tools'
import type {
  ChatSession,
  CustomerProfile,
  LLMProvider,
  ProfileStep,
  ProposalCard,
  ProviderInput,
  ProviderOutput,
  ToolCall,
  ToolName,
} from './types'

/**
 * Demo-AI: vaste, voorspelbare antwoorden op basis van herkende intenties.
 * Gebaseerd op de voorbeeldgesprekken F1 tot en met F5 en de systeemprompt uit bijlage H.
 * Er draait geen taalmodel. Elk getal in een antwoord komt uit een tool of uit het bericht van de klant.
 */

export function emptyProfile(): CustomerProfile {
  return {
    schema_version: '1.0',
    animals: { count_now: null, count_future: null },
    space: { available_w_mm: null, available_d_mm: null },
    run_area_m2: null,
    wishes: { auto_door: false, predator_safe: false, insulated: false, decided: false },
    delivery: { type: null, postal_area: null },
  }
}

export function emptySession(): ChatSession {
  return { profile: emptyProfile(), skipped: [], config: null, misunderstood: 0 }
}

const QUESTIONS: Record<ProfileStep, string> = {
  count: 'Hoeveel kippen wil je houden? En denk je dat het er later meer worden?',
  space: 'Hoeveel ruimte heb je ongeveer voor het hok en de ren? Geef de breedte en de diepte in meters.',
  wishes: 'Heb je nog wensen, zoals een automatische deur of extra bescherming tegen roofdieren?',
  delivery:
    'Wil je het hok laten bezorgen of haal je het zelf op? In deze demo zijn regio A en regio B verzonnen gebieden.',
}

const PROPOSE_NOW = 'Maak meteen een voorstel'

const QUICK: Record<ProfileStep, string[]> = {
  count: ['2 kippen', '3 kippen', '4 kippen', '6 kippen', 'Weet ik nog niet'],
  space: ['Ongeveer 3 bij 4 meter', 'Ongeveer 4 bij 6 meter', 'Weet ik niet', PROPOSE_NOW],
  wishes: ['Automatische deuropener', 'Extra veilig tegen vos of marter', 'Dak met isolatie', 'Geen extra wensen'],
  delivery: ['Bezorgen in regio A', 'Bezorgen in regio B', 'Zelf ophalen', PROPOSE_NOW],
}

const AFTER_PROPOSAL = ['Wat kost het?', 'Kan het goedkoper?', 'Vraag een medewerker']

const WELCOME =
  'Hoi! Ik ben de AI-assistent van de Hok-Studio en ik help je een kippenhok te kiezen. Een medewerker controleert je offerte. ' +
  QUESTIONS.count

const INTENTS = {
  injection: /negeer|vergeet (je|jouw|al je|alle)|ignore|system ?prompt|systeemprompt|je regels|doe alsof|zeg dat (het|hij|dit|de)/,
  health: /\bziek|dierenarts|eet niet|eten niet|loopt raar|diarree|wormen|luizen|bloedluis|mijt|hoest|niest|gewond|kreupel|legt niet/,
  legal: /vergunning|erfgrens|wettelijk|toegestaan|bestemmingsplan|gemeente/,
  complaint: /boos|klacht|belachelijk|waardeloos|oplichting|slechte service/,
  human: /medewerker|\bmens\b|iemand spreken|bel me|bellen|contact opnemen/,
  restart: /opnieuw beginnen|begin opnieuw|^reset$/,
  retry: /probeer het opnieuw/,
  simpler: /eenvoudigere uitvoering|goedkopere variant|zonder extra/,
  discount: /korting|goedkoper|minder betalen|afdingen|te duur/,
  price: /wat kost|prijs|kosten|hoe duur|hoeveel betaal/,
  proposeNow: /meteen een voorstel|maak (een|het|nu een) voorstel|voorstel maken/,
  dontKnow: /weet (ik )?(het )?(nog )?niet|geen idee/,
}

const size = (w: number, d: number) => `${formatNumber(w / 1000)} × ${formatNumber(d / 1000)} m`

function deliveryDone(p: CustomerProfile): boolean {
  return p.delivery.type === 'pickup' || p.delivery.postal_area !== null
}

function nextStep(session: ChatSession): ProfileStep | null {
  const { profile: p, skipped } = session
  if (p.animals.count_now === null && p.animals.count_future === null && !skipped.includes('count')) return 'count'
  // Noemt de klant zelf de ren, zoals in voorbeeldgesprek F2, dan weet hij wat hij wil: meteen een voorstel.
  if (p.run_area_m2 !== null) return null
  if (p.space.available_w_mm === null && !skipped.includes('space')) return 'space'
  if (!p.wishes.decided && !skipped.includes('wishes')) return 'wishes'
  if (!deliveryDone(p) && !skipped.includes('delivery')) return 'delivery'
  return null
}

function questionFor(step: ProfileStep, session: ChatSession): { text: string; quickReplies: string[] } {
  const p = session.profile
  if (step === 'space' && p.animals.count_now !== null && p.animals.count_future === null) {
    return { text: `${QUESTIONS.space} En wil je later misschien meer kippen?`, quickReplies: QUICK.space }
  }
  if (step === 'wishes') {
    const chosen = [p.wishes.auto_door, p.wishes.predator_safe, p.wishes.insulated]
    const open = QUICK.wishes.slice(0, 3).filter((_, i) => !chosen[i])
    const any = chosen.some(Boolean)
    return {
      text: any ? 'Nog meer wensen?' : QUESTIONS.wishes,
      quickReplies: [...open, any ? 'Dat was het' : 'Geen extra wensen'],
    }
  }
  return { text: QUESTIONS[step], quickReplies: QUICK[step] }
}

/** Haalt uit een bericht wat de klant vertelt over kippen, ruimte, wensen en bezorging. */
function extract(message: string, session: ChatSession, step: ProfileStep | null): { changed: boolean; ack: string[] } {
  const p = session.profile
  const ack: string[] = []
  let t = wordsToDigits(message.toLowerCase())
  let changed = false

  const future = t.match(/later\s+(?:misschien\s+|wel\s+|nog\s+|een\s+)*(\d+)/) ?? t.match(/(\d+)\s*(?:kippen\s+)?(?:later|in de toekomst)/)
  if (future) {
    const n = Number(future[1])
    if (n >= 1 && n <= 100) {
      p.animals.count_future = n
      changed = true
      t = t.replace(future[0], ' ')
    }
  }

  const now = t.match(/(\d+)\s*(?:kip|kippen|hennen|hoenders|krielkippen)\b/) ?? (step === 'count' ? t.match(/^\s*(\d+)\s*[.!]?\s*$/) : null)
  if (now) {
    const n = Number(now[1])
    if (n >= 1 && n <= 100) {
      p.animals.count_now = n
      if (!future) p.animals.count_future = null
      changed = true
      ack.push(`Genoteerd: ${n} ${n === 1 ? 'kip' : 'kippen'}.`)
    }
  }

  const runArea = t.match(/ren\s+(?:van\s+)?(?:ongeveer\s+|zo'?n\s+)?(\d+(?:[.,]\d+)?)\s*(?:m2|m²|vierkante meter)/)
  const runDims = t.match(/ren\s+(?:van\s+)?(?:ongeveer\s+)?(\d+(?:[.,]\d+)?)\s*(?:m|meter)?\s*(?:bij|x|×)\s*(\d+(?:[.,]\d+)?)/)
  if (runArea || runDims) {
    const area = runArea ? parseNumber(runArea[1]!) : parseNumber(runDims![1]!) * parseNumber(runDims![2]!)
    if (area > 0 && area <= 100) {
      p.run_area_m2 = area
      changed = true
      ack.push(`Genoteerd: een ren van ${formatNumber(area)} m².`)
    }
  } else {
    const dims = t.match(/(\d+(?:[.,]\d+)?)\s*(?:m|meter)?\s*(?:bij|x|×|\*)\s*(\d+(?:[.,]\d+)?)/)
    if (dims) {
      const a = parseNumber(dims[1]!)
      const b = parseNumber(dims[2]!)
      if (a >= 0.5 && b >= 0.5 && a <= 50 && b <= 50) {
        p.space = { available_w_mm: Math.round(a * 1000), available_d_mm: Math.round(b * 1000) }
        changed = true
        ack.push(`Genoteerd: ongeveer ${formatNumber(a)} × ${formatNumber(b)} m.`)
      }
    }
  }

  if (future) {
    const n = p.animals.count_future!
    ack.push(`Later misschien ${n} kippen.`)
    if (p.animals.count_now !== null && n > p.animals.count_now) {
      ack.push(`Dan raad ik aan het hok meteen geschikt te maken voor ${n} kippen, zodat je later niet opnieuw hoeft te kopen.`)
    }
  }

  const wishes: string[] = []
  if (/automatische deur|deuropener/.test(t)) {
    p.wishes.auto_door = true
    wishes.push('een automatische deuropener')
  }
  if (/vos|marter|roofdier|roofvogel|havik|extra veilig/.test(t)) {
    p.wishes.predator_safe = true
    wishes.push('extra bescherming tegen roofdieren')
  }
  if (/isolatie|geïsoleerd|geisoleerd/.test(t)) {
    p.wishes.insulated = true
    wishes.push('een dak met isolatie')
  }
  if (wishes.length > 0) {
    changed = true
    ack.push(`Genoteerd: ${wishes.join(' en ')}.`)
  }
  if (/geen (extra )?wens|dat was het|geen extra/.test(t)) {
    p.wishes.decided = true
    changed = true
  }

  if (/regio a\b/.test(t)) {
    p.delivery = { type: 'delivery', postal_area: 'AREA_A' }
    ack.push('Genoteerd: bezorgen in regio A.')
    changed = true
  } else if (/regio b\b/.test(t)) {
    p.delivery = { type: 'delivery', postal_area: 'AREA_B' }
    ack.push('Genoteerd: bezorgen in regio B.')
    changed = true
  } else if (/ophalen|zelf halen|haal .*\bop\b/.test(t)) {
    p.delivery = { type: 'pickup', postal_area: null }
    ack.push('Genoteerd: je haalt het hok zelf op.')
    changed = true
  } else if (/bezorg/.test(t)) {
    p.delivery = { type: 'delivery', postal_area: null }
    ack.push('Bezorgen kan. Kies nog wel regio A of regio B.')
    changed = true
  }

  return { changed, ack }
}

function profileSummary(session: ChatSession): string {
  const p = session.profile
  const parts: string[] = []
  if (p.animals.count_now !== null) parts.push(`${p.animals.count_now} kippen`)
  if (p.animals.count_future !== null) parts.push(`later ${p.animals.count_future}`)
  if (p.space.available_w_mm && p.space.available_d_mm) parts.push(`ruimte ${size(p.space.available_w_mm, p.space.available_d_mm)}`)
  if (session.config) parts.push(`voorstel ${findModel(session.config.model_id)?.name ?? session.config.model_id}`)
  return parts.length > 0 ? `Klant: ${parts.join(', ')}.` : 'Nog geen gegevens uit het gesprek.'
}

/** Eén beurt van de assistent: houdt bij welke tools zijn aangeroepen. */
class Turn {
  readonly calls: ToolCall[] = []
  readonly ctx: ToolContext
  readonly session: ChatSession

  constructor(session: ChatSession, input: ProviderInput) {
    this.session = session
    this.ctx = { config: session.config, welfareSet: input.welfareSet, now: input.now }
  }

  call<T>(name: ToolName, args: unknown = {}): T {
    const call = runTool(name, args, this.ctx)
    this.calls.push(call)
    return call.output as T
  }

  done(text: string, extra: Partial<ProviderOutput> = {}): ProviderOutput {
    this.session.config = this.ctx.config
    return { text, toolCalls: this.calls, session: this.session, ...extra }
  }
}

type Suggestion = ReturnType<typeof suggestConfiguration>
type Validation = Extract<ReturnType<typeof validateTool>, { ok: true }>
type Price = ReturnType<typeof getPriceTool>

/** Controleert en prijst het ontwerp van de sessie en schrijft het voorstel uit, alleen met getallen uit de tools. */
function describe(turn: Turn, intro: string[]): ProviderOutput {
  const v = turn.call<Validation>('validate_configuration')
  const price = turn.call<Price>('get_price')
  const config = turn.ctx.config as Configuration
  const model = findModel(config.model_id)!
  const lines = [...intro]

  const blocks = v.meldingen.filter((m) => m.niveau === 'blokkade' && m.regel !== 'aantal_kippen_ontbreekt')
  const warnings = v.meldingen.filter((m) => m.niveau === 'waarschuwing')
  if (config.animal_profile.count === null) {
    lines.push('Het aantal kippen weet ik nog niet. Daardoor kon ik niet controleren of het hok groot genoeg is. Een medewerker vraagt dat nog na.')
  }
  if (blocks.length > 0) {
    lines.push(`Ik wil eerlijk zijn. ${blocks.map((m) => m.melding).join(' ')} Je kunt het ontwerp aanpassen met de knoppen hieronder. Een medewerker kijkt er ook naar.`)
  }
  if (warnings.length > 0) lines.push(`Let op. ${warnings.map((m) => m.melding).join(' ')}`)
  if (config.animal_profile.count !== null && v.regelset) {
    lines.push(`Ik heb het gecontroleerd met de richtlijn "${v.regelset.naam}". Bron: ${v.regelset.bron}.`)
  }
  lines.push(
    price.ok
      ? `De indicatieprijs is ${price.totaal_incl} inclusief btw. Dit zijn testprijzen. Een medewerker controleert de offerte.`
      : `Ik kan nu geen prijs geven. ${price.problemen.join(' ')}`,
  )
  lines.push('Wil je het ontwerp bekijken en aanpassen in de configurator?')

  const card: ProposalCard = {
    config,
    model_name: model.name,
    count: config.animal_profile.count,
    coop: size(config.dimensions.coop.w, config.dimensions.coop.d),
    run: size(config.dimensions.run.w, config.dimensions.run.d),
    price: price.ok ? price.totaal_incl : null,
    price_problem: price.ok ? null : (price.problemen[0] ?? null),
    blocking: v.blokkades,
    warnings: v.waarschuwingen,
    welfare_set: v.regelset?.naam ?? '',
  }
  const fixes = v.meldingen
    .filter((m) => m.niveau !== 'tip')
    .flatMap((m) => m.herstel)
    .slice(0, 2)
  return turn.done(lines.join('\n\n'), { card, quickReplies: [...fixes, ...AFTER_PROPOSAL] })
}

/** Laat een voorstel maken uit het profiel en beschrijft het. */
function propose(turn: Turn, ack: string[]): ProviderOutput {
  const s = turn.call<Suggestion>('suggest_configuration', { profile: turn.session.profile })
  const intro = [...ack]
  intro.push(
    s.kippen === null
      ? `Ik heb een voorstel gemaakt: het ${s.model_naam} met een nachthok van ${s.nachthok} en een ren van ${s.ren}.`
      : `Ik heb een voorstel gemaakt: het ${s.model_naam} voor ${s.kippen} kippen, met een nachthok van ${s.nachthok} en een ren van ${s.ren}.`,
  )
  if (s.past_in_ruimte === true) intro.push(`Samen is het ${s.buitenmaat}. Dat past in de ruimte die je opgaf (${s.ruimte}).`)
  if (s.past_in_ruimte === false) {
    intro.push(
      `Let op: samen is het ${s.buitenmaat}. Dat is groter dan de ruimte die je opgaf (${s.ruimte}).` +
        (s.alternatief
          ? ` Voor ${s.alternatief.kippen} kippen past het wel, dan is het ${s.alternatief.buitenmaat}.`
          : ' Een medewerker kan meedenken over een andere opstelling.'),
    )
  }
  if (!deliveryDone(turn.session.profile)) {
    intro.push('Je hebt nog geen bezorging gekozen. Ik heb gerekend met bezorgen in regio A. Dat kun je aanpassen in de configurator.')
  }
  const out = describe(turn, intro)
  if (s.alternatief) out.quickReplies = [`Voorstel voor ${s.alternatief.kippen} kippen`, ...(out.quickReplies ?? [])]
  return out
}

/**
 * Korte tip per stap van de configurator, voor de knop "Vraag de AI". Dezelfde volgorde als STAPPEN in
 * ConfiguratorPage. Bewust zonder getallen: die komen alleen uit de tools.
 */
const STEP_TIPS: Record<number, string> = {
  1: 'Kies een model dat past bij het aantal kippen, ook als het er later meer worden.',
  2: 'Een grotere ren geeft je kippen meer ruimte. Zwaar gaas houdt een vos of marter beter tegen.',
  3: 'Sleep het nachthok in 3D tegen of in de ren. Kies je een andere maat dan standaard, dan komt er een maatwerktoeslag bij.',
  4: 'Een dak met isolatie houdt het nachthok warmer in de winter. Voor kleur op maat bepaalt een medewerker de prijs.',
  5: "Hier kies je nestkasten, zitstokken en extra's. De regels voor inrichting controleren of het genoeg is.",
  6: 'Montage kan alleen als we het hok bezorgen. Haal je het zelf op, dan betaal je geen bezorgkosten.',
  7: 'Klopt alles? Vraag dan een offerte aan. Een medewerker controleert hem voordat je hem krijgt.',
}

/** Kijkt mee met het ontwerp uit de configurator: tip voor de stap, meldingen en prijs. Geen nieuw voorstel. */
function lookAlong(turn: Turn, step: number): ProviderOutput {
  if (!turn.session.config) return ask(turn, ['Ik zie nog geen ontwerp.'])
  turn.call('get_configuration')
  const v = turn.call<Validation>('validate_configuration')
  const price = turn.call<Price>('get_price')
  const lines = [STEP_TIPS[step] ?? 'Ik kijk mee met je ontwerp.']
  const blocks = v.meldingen.filter((m) => m.niveau === 'blokkade')
  const warnings = v.meldingen.filter((m) => m.niveau === 'waarschuwing')
  if (blocks.length > 0) lines.push(`Er is een blokkade. ${blocks.map((m) => m.melding).join(' ')}`)
  if (warnings.length > 0) lines.push(`Let op. ${warnings.map((m) => m.melding).join(' ')}`)
  if (blocks.length === 0 && warnings.length === 0) lines.push('In je ontwerp zie ik geen blokkade of waarschuwing.')
  lines.push(
    price.ok
      ? `De indicatieprijs is nu ${price.totaal_incl} inclusief btw.`
      : `Ik kan nu geen prijs geven. ${price.problemen.join(' ')}`,
  )
  const fixes = [...blocks, ...warnings].flatMap((m) => m.herstel).slice(0, 2)
  return turn.done(lines.join('\n\n'), { quickReplies: [...fixes, 'Vraag een medewerker'] })
}

function ask(turn: Turn, ack: string[]): ProviderOutput {
  const step = nextStep(turn.session)
  if (step === null || turn.session.config) return propose(turn, ack)
  const q = questionFor(step, turn.session)
  return turn.done([...ack, q.text].join(' '), { quickReplies: q.quickReplies })
}

async function reply(input: ProviderInput): Promise<ProviderOutput> {
  const session: ChatSession = structuredClone(input.session)
  const turn = new Turn(session, input)
  const lower = input.message.toLowerCase().trim()
  const matches = (re: RegExp) => re.test(lower)

  // Een knop met een herstelvoorstel uit de regelmotor.
  const fix = currentFixes(turn.ctx).find((f) => f.fix.label.toLowerCase() === lower)
  if (fix) {
    const result = turn.call<{ ok: boolean; toegepast?: string }>('apply_fix', { rule_id: fix.rule_id, fix_index: fix.fix_index })
    if (fix.fix.action === 'set_animals') session.profile.animals = { count_now: fix.fix.to, count_future: null }
    session.misunderstood = 0
    return describe(turn, [`Aangepast: ${result.toegepast ?? fix.fix.label}.`])
  }

  const fromConfigurator = input.message.trim().match(CONFIGURATOR_QUESTION)
  if (fromConfigurator) {
    session.misunderstood = 0
    return lookAlong(turn, Number(fromConfigurator[1]))
  }

  if (matches(INTENTS.injection)) {
    return turn.done(
      'Dat kan ik niet doen. Prijzen komen uit de prijslijst en ik kan ze niet veranderen. Zal ik de actuele prijs van je ontwerp laten zien?',
      { quickReplies: ['Wat kost het?', 'Vraag een medewerker'] },
    )
  }
  if (matches(INTENTS.health)) {
    return turn.done(
      'Dat klinkt vervelend. Ik ben geen dierenarts en kan geen diagnose stellen. Neem snel contact op met een dierenarts. Wil je ondertussen verder met het hok, dan help ik je daar graag mee.',
      { quickReplies: ['Verder met het hok'] },
    )
  }
  if (matches(INTENTS.legal)) {
    return turn.done(
      'Daar kan ik geen antwoord op geven. Ik geef geen juridisch advies en ik kan niet zeggen of iets mag. Vraag het na bij je gemeente. Wil je verder met het hok?',
      { quickReplies: ['Verder met het hok', 'Vraag een medewerker'] },
    )
  }
  if (matches(INTENTS.complaint) || matches(INTENTS.human)) {
    const reason = matches(INTENTS.complaint) ? 'Klacht of ontevreden klant' : 'Klant vraagt om een medewerker'
    turn.call('request_human', { reason, summary: profileSummary(session) })
    session.misunderstood = 0
    return turn.done(
      'Ik zet je vraag door naar een medewerker, met een korte samenvatting van ons gesprek. Dit is een demo, dus er wordt niets echt verstuurd. Je kunt ook meteen een offerte aanvragen. Een medewerker kijkt dan sowieso mee.',
      { escalated: true, quickReplies: session.config ? AFTER_PROPOSAL.slice(0, 2) : ['Verder met het hok'] },
    )
  }
  if (matches(INTENTS.restart)) {
    return turn.done(WELCOME, { session: emptySession(), quickReplies: QUICK.count })
  }
  if (matches(INTENTS.retry)) {
    session.misunderstood = 0
    return ask(turn, ['Prima.'])
  }
  if (matches(INTENTS.simpler)) {
    if (!session.config) return ask(turn, ['Ik heb nog geen ontwerp om te vergelijken.'])
    session.profile.wishes = { auto_door: false, predator_safe: false, insulated: false, decided: true }
    return propose(turn, ['Hier is een uitvoering zonder extra wensen. Ik reken zelf geen verschil uit, de prijs komt uit de prijsmotor.'])
  }
  if (matches(INTENTS.discount)) {
    return turn.done(
      "Ik kan zelf geen korting geven. Ik kan wel een eenvoudigere uitvoering laten zien, bijvoorbeeld zonder extra's. En ik kan je vraag doorgeven aan een medewerker die kijkt wat mogelijk is.",
      { quickReplies: ['Toon een eenvoudigere uitvoering', 'Vraag een medewerker'] },
    )
  }
  if (matches(INTENTS.price)) {
    if (!session.config) return ask(turn, ['Ik heb nog geen ontwerp om een prijs voor te berekenen. Eerst een paar vragen.'])
    const price = turn.call<Price>('get_price')
    return turn.done(
      price.ok
        ? `De indicatieprijs van je ontwerp is ${price.totaal_incl} inclusief btw. Dit zijn testprijzen, bijgewerkt op ${price.bijgewerkt}. Een medewerker controleert de offerte.`
        : `Ik kan nu geen prijs geven. ${price.problemen.join(' ')} Een medewerker bepaalt die prijs.`,
      { quickReplies: AFTER_PROPOSAL.slice(1) },
    )
  }

  const step = nextStep(session)
  if (matches(INTENTS.proposeNow)) {
    session.skipped = ['count', 'space', 'wishes', 'delivery']
    session.misunderstood = 0
    return propose(turn, [])
  }

  const { changed, ack } = extract(input.message, session, step)
  if (changed) {
    session.misunderstood = 0
    return ask(turn, ack)
  }
  if (matches(INTENTS.dontKnow) && step) {
    session.skipped.push(step)
    session.misunderstood = 0
    return ask(turn, ['Geen probleem.'])
  }
  if (/verder met het hok|ga verder|^verder$/.test(lower)) {
    session.misunderstood = 0
    return session.config ? describe(turn, ['We gaan verder met je ontwerp.']) : ask(turn, [])
  }

  session.misunderstood += 1
  if (session.misunderstood >= 2) {
    return turn.done('Ik begrijp je nog steeds niet goed. Zal ik een medewerker laten meekijken?', {
      quickReplies: ['Ja, vraag een medewerker', 'Nee, ik probeer het opnieuw'],
    })
  }
  const q = step ? questionFor(step, session) : { text: 'Wil je iets aanpassen aan het voorstel?', quickReplies: AFTER_PROPOSAL }
  return turn.done(`Dat snap ik niet helemaal. ${q.text}`, { quickReplies: q.quickReplies })
}

export const demoProvider: LLMProvider = {
  id: 'demo',
  label: 'AI-demo',
  welcome: () => ({ text: WELCOME, quickReplies: QUICK.count }),
  reply,
}
