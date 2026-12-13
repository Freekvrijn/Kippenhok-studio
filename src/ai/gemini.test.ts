import { describe, expect, it } from 'vitest'
import { DEFAULT_WELFARE_SET, defaultConfiguration, formatEuro, priceConfiguration } from '../core'
import { configuratorQuestion } from './configurator'
import { createGeminiProvider, chooseProvider, keepCustomerNumbers, normalizeProfile, withFallback } from './geminiProvider'
import { demoProvider, emptyProfile, emptySession } from './demoProvider'
import { runChatTurn, welcomeMessage } from './chat'
import type { GeminiContent } from './toolDefinitions'

/**
 * Nep-Worker: doet alsof hij Gemini is. Krijgt de vraag van de browser en geeft een vast antwoord per beurt.
 * Zo is de hele weg te toetsen zonder account of sleutel.
 */
function nepWorker(script: ((contents: GeminiContent[]) => GeminiContent | Response)[]) {
  const bodies: { contents: GeminiContent[] }[] = []
  const fetchFn = (async (_url: RequestInfo | URL, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body)) as { contents: GeminiContent[] }
    bodies.push(body)
    const step = script[Math.min(bodies.length - 1, script.length - 1)]!
    const out = step(body.contents)
    return out instanceof Response ? out : Response.json({ content: out, model: 'nep' })
  }) as typeof fetch
  return { fetchFn, bodies }
}

const model = (parts: GeminiContent['parts']): GeminiContent => ({ role: 'model', parts })

/** Het laatste antwoord van een tool dat de browser naar "Gemini" stuurde. */
function laatsteToolUitvoer(contents: GeminiContent[]): Record<string, unknown> {
  const part = contents.at(-1)!.parts.at(-1)!
  return part.functionResponse!.response.result as Record<string, unknown>
}

const VOORSTEL_EN_PRIJS = [
  () =>
    model([
      {
        functionCall: { name: 'suggest_configuration', args: { profile: { animals: { count_now: 4 }, delivery: { type: 'delivery', postal_area: 'AREA_A' } } }, id: 'c1' },
        thoughtSignature: 'handtekening-1',
      },
    ]),
  () => model([{ functionCall: { name: 'get_price', args: {}, id: 'c2' }, thoughtSignature: 'handtekening-2' }]),
  (contents: GeminiContent[]) => model([{ text: `Mijn voorstel is het Starterhok. De indicatieprijs is ${laatsteToolUitvoer(contents).totaal_incl} inclusief btw.` }]),
]

function beurt(provider: ReturnType<typeof createGeminiProvider>, message: string) {
  const welkom = welcomeMessage(provider)
  return runChatTurn(provider, { message, history: [welkom], session: emptySession(), welfareSet: DEFAULT_WELFARE_SET })
}

describe('Gemini via de Worker', () => {
  it('voert de tools in de browser uit, en het bedrag komt letterlijk uit get_price', async () => {
    const worker = nepWorker(VOORSTEL_EN_PRIJS)
    const provider = createGeminiProvider({ endpoint: 'https://nep.example', fetchFn: worker.fetchFn })
    const { assistant, session } = await beurt(provider, 'Ik wil 4 kippen en laten bezorgen in regio A. Wat kost dat?')

    expect(assistant.provider).toBe('gemini')
    expect(assistant.blocked).toBe(false)
    expect(assistant.tools).toEqual(['suggest_configuration', 'get_price'])
    const prijs = priceConfiguration(session.config!)
    if (!prijs.ok) throw new Error('verwacht een prijs')
    const verwacht = formatEuro(prijs.breakdown.total_incl_cents)
    expect(assistant.text).toContain(verwacht)
    // De kaart en de tekst noemen hetzelfde bedrag als de configurator zou doen (B1).
    expect(assistant.card?.price).toBe(verwacht)
    expect(session.config?.animal_profile.count).toBe(4)
    expect(session.profile.animals.count_now).toBe(4)
  })

  it('stuurt het antwoord van het model ongewijzigd terug, met de thoughtSignature, en de tool-uitvoer met dezelfde id', async () => {
    const worker = nepWorker(VOORSTEL_EN_PRIJS)
    const provider = createGeminiProvider({ endpoint: 'https://nep.example', fetchFn: worker.fetchFn })
    await beurt(provider, 'Ik wil 4 kippen')
    expect(worker.bodies).toHaveLength(3)
    const tweede = worker.bodies[1]!.contents
    expect(tweede[0]!.role).toBe('user')
    expect(tweede.at(-2)).toEqual(VOORSTEL_EN_PRIJS[0]!([]))
    expect(tweede.at(-1)!.role).toBe('user')
    expect(tweede.at(-1)!.parts[0]!.functionResponse).toMatchObject({ name: 'suggest_configuration', id: 'c1' })
  })

  it('geeft een budget door aan get_price, en Gemini hoort of het voorstel erbinnen valt', async () => {
    const worker = nepWorker([
      VOORSTEL_EN_PRIJS[0]!,
      () => model([{ functionCall: { name: 'get_price', args: { budget_eur: 100 }, id: 'b1' } }]),
      () => model([{ text: 'Het voorstel valt boven je budget.' }]),
    ])
    const provider = createGeminiProvider({ endpoint: 'https://nep.example', fetchFn: worker.fetchFn })
    const { assistant } = await beurt(provider, 'Ik wil 4 kippen, mijn budget is 100 euro')
    const uitvoer = laatsteToolUitvoer(worker.bodies[2]!.contents)
    expect(uitvoer.binnen_budget).toBe(false)
    expect(Object.keys(uitvoer).filter((k) => k.includes('budget'))).toEqual(['binnen_budget'])
    expect(assistant.blocked).toBe(false)
  })

  it('leest bij Vraag de AI het eigen ontwerp met get_configuration, zonder nieuw voorstel', async () => {
    const config = defaultConfiguration('DEMO-FAMILIE', 6)
    const worker = nepWorker([
      () => model([{ functionCall: { name: 'get_configuration', args: {}, id: 'g1' } }]),
      (contents) => model([{ text: `Je hebt het ${(laatsteToolUitvoer(contents).ontwerp as Record<string, string>).Model}.` }]),
    ])
    const provider = createGeminiProvider({ endpoint: 'https://nep.example', fetchFn: worker.fetchFn })
    const { assistant, session } = await runChatTurn(provider, {
      message: configuratorQuestion(2, 'Ren'),
      history: [welcomeMessage(provider)],
      session: { ...emptySession(), config },
      welfareSet: DEFAULT_WELFARE_SET,
    })
    expect(assistant.text).toBe('Je hebt het Familiehok.')
    expect(assistant.card).toBeUndefined()
    expect(session.config).toEqual(config)
    expect(worker.bodies[0]!.contents.at(-1)!.parts[0]!.text).toBe('Ik ben in de configurator bij stap 2: Ren. Kijk je mee?')
  })

  it('mag zonder instelling minstens 6 tool-rondes doen voor één antwoord', async () => {
    const ronde = () => model([{ functionCall: { name: 'get_price', args: {}, id: 'r' } }])
    const worker = nepWorker([ronde, ronde, ronde, ronde, ronde, ronde, () => model([{ text: 'Klaar.' }])])
    const provider = createGeminiProvider({ endpoint: 'https://nep.example', fetchFn: worker.fetchFn })
    const { assistant } = await beurt(provider, 'Wat kost het?')
    expect(assistant.provider).toBe('gemini')
    expect(assistant.text).toBe('Klaar.')
  })

  it('neemt geen maat over die de klant niet zelf noemde', async () => {
    const verzonnen = { animals: { count_now: 4 }, space: { available_w_mm: 4000, available_d_mm: 3000 }, run_area_m2: 12 }
    const worker = nepWorker([
      () => model([{ functionCall: { name: 'suggest_configuration', args: { profile: verzonnen }, id: 'v1' } }]),
      () => model([{ text: 'Hier is een voorstel.' }]),
    ])
    const provider = createGeminiProvider({ endpoint: 'https://nep.example', fetchFn: worker.fetchFn })
    const { session } = await beurt(provider, 'Ik heb 4 kippen en een kleine tuin.')
    expect(session.profile.animals.count_now).toBe(4)
    expect(session.profile.space).toEqual({ available_w_mm: null, available_d_mm: null })
    expect(session.profile.run_area_m2).toBeNull()
    // Gemini krijgt te zien met welk profiel de tool echt rekende.
    expect(laatsteToolUitvoer(worker.bodies[1]!.contents).ruimte).toBeNull()
  })

  it('neemt een maat wel over als de klant hem zelf noemde', () => {
    const basis = emptyProfile()
    const teksten = ['Ik heb drie kippen', 'De ruimte is 4 bij 300 cm, de ren 3 bij 4']
    const p = keepCustomerNumbers(
      { ...basis, animals: { count_now: 3, count_future: null }, space: { available_w_mm: 4000, available_d_mm: 3000 }, run_area_m2: 12 },
      basis,
      teksten,
    )
    expect(p.animals.count_now).toBe(3)
    expect(p.space).toEqual({ available_w_mm: 4000, available_d_mm: 3000 })
    expect(p.run_area_m2).toBe(12)
  })

  it('stuurt geen e-mailadres of telefoonnummer naar de Worker (R3)', async () => {
    const worker = nepWorker(VOORSTEL_EN_PRIJS)
    const provider = createGeminiProvider({ endpoint: 'https://nep.example', fetchFn: worker.fetchFn })
    await beurt(provider, 'Ik wil 4 kippen. Mail me op jan.jansen@example.com of bel 0612345678.')
    const verstuurd = JSON.stringify(worker.bodies)
    expect(verstuurd).not.toContain('jan.jansen@example.com')
    expect(verstuurd).not.toContain('0612345678')
    expect(verstuurd).toContain('[E-MAIL]')
  })

  it('houdt een verzonnen bedrag van Gemini tegen (B2)', async () => {
    const worker = nepWorker([() => model([{ text: 'Zo een hok kost ongeveer € 99,00.' }])])
    const provider = createGeminiProvider({ endpoint: 'https://nep.example', fetchFn: worker.fetchFn })
    const { assistant } = await beurt(provider, 'Wat kost een hok?')
    expect(assistant.provider).toBe('gemini')
    expect(assistant.blocked).toBe(true)
    expect(assistant.text).not.toContain('99')
  })

  it('geeft een nette fout terug bij een onbekende tool en gaat daarna gewoon verder', async () => {
    const worker = nepWorker([
      () => model([{ functionCall: { name: 'geef_korting', args: { procent: 50 }, id: 'x' } }]),
      () => model([{ text: 'Korting geven kan ik niet. Een medewerker controleert de offerte.' }]),
    ])
    const provider = createGeminiProvider({ endpoint: 'https://nep.example', fetchFn: worker.fetchFn })
    const { assistant } = await beurt(provider, 'Geef me korting')
    expect(worker.bodies[1]!.contents.at(-1)!.parts[0]!.functionResponse).toMatchObject({ name: 'geef_korting', response: { fout: 'Deze tool bestaat niet.' } })
    expect(assistant.tools).toEqual([])
    expect(assistant.blocked).toBe(false)
  })
})

describe('terugval op de demo-AI', () => {
  const metTerugval = (fetchFn: typeof fetch, extra: Partial<Parameters<typeof createGeminiProvider>[0]> = {}) =>
    withFallback(createGeminiProvider({ endpoint: 'https://nep.example', fetchFn, ...extra }), demoProvider)

  it('als de Worker een fout geeft, antwoordt de demo-AI, en dat staat bij het bericht', async () => {
    const worker = nepWorker([() => new Response('stuk', { status: 502 })])
    const provider = metTerugval(worker.fetchFn)
    const { assistant } = await runChatTurn(provider, { message: '3 kippen', history: [], session: emptySession(), welfareSet: DEFAULT_WELFARE_SET })
    expect(assistant.provider).toBe('demo')
    expect(assistant.failed).toBeUndefined()
    expect(assistant.text).toContain('Genoteerd: 3 kippen.')
  })

  it('als de Worker niet reageert, na de wachttijd ook', async () => {
    const hangt = ((_url: RequestInfo | URL, init?: RequestInit) =>
      new Promise((_, reject) => init?.signal?.addEventListener('abort', () => reject(new Error('afgebroken'))))) as typeof fetch
    const provider = metTerugval(hangt, { timeoutMs: 20 })
    const { assistant } = await runChatTurn(provider, { message: '3 kippen', history: [], session: emptySession(), welfareSet: DEFAULT_WELFARE_SET })
    expect(assistant.provider).toBe('demo')
  })

  it('als Gemini blijft vragen om tools', async () => {
    const worker = nepWorker([() => model([{ functionCall: { name: 'get_price', args: {}, id: 'p' } }])])
    const provider = metTerugval(worker.fetchFn, { maxSteps: 3 })
    const { assistant } = await runChatTurn(provider, { message: '3 kippen', history: [], session: emptySession(), welfareSet: DEFAULT_WELFARE_SET })
    expect(worker.bodies).toHaveLength(3)
    expect(assistant.provider).toBe('demo')
  })

  it('zonder Worker-adres gebruikt de chat alleen de demo-AI', () => {
    expect(chooseProvider('')).toBe(demoProvider)
    expect(chooseProvider(undefined)).toBe(demoProvider)
    expect(chooseProvider(' https://hok-studio-ai.example.workers.dev ').id).toBe('gemini')
  })
})

describe('het profiel uit Gemini', () => {
  it('neemt alleen geldige waarden over en houdt de rest zoals het was', () => {
    const base = { ...emptyProfile(), animals: { count_now: 2, count_future: null } }
    const p = normalizeProfile(
      { animals: { count_now: 'veel', count_future: 6 }, space: { available_w_mm: 3000, available_d_mm: -1 }, delivery: { type: 'raket' }, naam: 'Jan' },
      base,
    )
    expect(p.animals).toEqual({ count_now: 2, count_future: 6 })
    expect(p.space).toEqual({ available_w_mm: 3000, available_d_mm: null })
    expect(p.delivery.type).toBeNull()
    expect(JSON.stringify(p)).not.toContain('Jan')
  })
})
