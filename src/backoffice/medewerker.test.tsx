import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { resetDemo, useDemoStore } from '../app/demoStore'
import { SEED_REFS, withSeeds } from '../app/seeds'
import { initialStudio, quoteFor, resetStudio, useStudioStore } from '../app/studioStore'
import { formatEuro, parseEuro, priceConfiguration } from '../core'
import { GOLDEN_CASES } from '../core/golden/prijs.golden'
import { BASIS } from '../core/golden/prijs.golden'
import { VERZONNEN_CONTACT } from '../customer/AanvraagPage'

const [VOLLEDIG, ZONDER_AANTAL] = SEED_REFS
const NU = '2026-12-13T10:00:00Z'

function openPagina(pad: string) {
  window.location.hash = `#${pad}`
  return render(<App />)
}

const store = () => useStudioStore.getState()
const inquiry = (ref: string) => store().inquiries.find((i) => i.ref === ref)!
const quote = (ref: string) => quoteFor(store().quotes, ref)!
const laatsteLog = () => store().audit.at(-1)!

beforeEach(() => {
  localStorage.clear()
  resetStudio()
  useDemoStore.setState({ role: 'medewerker' })
  window.location.hash = '#/'
})

describe('klaargezette aanvragen', () => {
  it('staan er meteen: één volledige en één zonder aantal kippen', () => {
    expect(store().inquiries.map((i) => i.ref).sort()).toEqual([VOLLEDIG, ZONDER_AANTAL])
    expect(inquiry(VOLLEDIG).config.animal_profile.count).toBe(4)
    expect(inquiry(VOLLEDIG).validation.blocking).toBe(0)
    expect(inquiry(ZONDER_AANTAL).config.animal_profile.count).toBeNull()
    expect(inquiry(ZONDER_AANTAL).validation.results.map((r) => r.rule_id)).toContain('aantal_kippen_ontbreekt')
  })

  it('de volledige aanvraag heeft dezelfde prijs als de handberekening van golden case G06', () => {
    const g06 = GOLDEN_CASES.find((g) => g.id === 'G06')!
    const price = inquiry(VOLLEDIG).price
    expect(price.ok && g06.verwacht.ok).toBe(true)
    if (price.ok && g06.verwacht.ok) expect(price.breakdown.total_incl_cents).toBe(g06.verwacht.totaal_incl)
  })

  it('staan er weer na "Demo resetten", ook als je eerst alles hebt afgehandeld', () => {
    const q = store().startReview(VOLLEDIG, NU)!
    store().approveQuote(q.ref, '', NU)
    store().sendQuote(q.ref, NU)
    resetDemo()
    expect(store().quotes).toEqual([])
    expect(store().inquiries.map((i) => i.status)).toEqual(['ontvangen', 'ontvangen'])
  })

  it('komen erbij in een browser van vóór ronde 4, zonder eigen aanvragen weg te halen', () => {
    useStudioStore.getState().setDesign(BASIS, 'configurator')
    const eigen = store().submitInquiry({ contact: VERZONNEN_CONTACT, consent: { processing: true, contact: true, share_chat: false } })
    const oud = { ...initialStudio(), inquiries: [eigen], audit: [] }
    const nieuw = withSeeds(oud)
    expect(nieuw.inquiries.map((i) => i.ref)).toEqual([eigen.ref, ZONDER_AANTAL, VOLLEDIG])
    expect(withSeeds(nieuw)).toBe(nieuw)
  })
})

describe('B3: geen offerte zonder goedkeuring', () => {
  it('opent een medewerker de aanvraag, dan is er een concept en ziet de klant "In behandeling"', () => {
    const q = store().startReview(VOLLEDIG, NU)!
    expect(q.status).toBe('concept')
    expect(inquiry(VOLLEDIG).status).toBe('in_behandeling')
    // Nog een keer openen maakt geen tweede concept.
    expect(store().startReview(VOLLEDIG, NU)).toEqual(q)
    expect(store().quotes).toHaveLength(1)
  })

  it('weigert verzenden van een concept en zet dat in het logboek', () => {
    const q = store().startReview(VOLLEDIG, NU)!
    const result = store().sendQuote(q.ref, NU)
    expect(result.ok).toBe(false)
    expect(quote(VOLLEDIG).status).toBe('concept')
    expect(laatsteLog()).toMatchObject({ actor: 'systeem', action: 'verzenden geweigerd', ref: VOLLEDIG })
  })

  it('weigert verzenden van een tegengehouden offerte', () => {
    const q = store().startReview(ZONDER_AANTAL, NU)!
    store().holdQuote(q.ref, 'Aantal kippen navragen', NU)
    expect(store().sendQuote(q.ref, NU).ok).toBe(false)
    expect(quote(ZONDER_AANTAL).status).toBe('tegengehouden')
  })

  it('na goedkeuren kan verzenden, en dan staat de aanvraag op "offerte klaar"', () => {
    const q = store().startReview(VOLLEDIG, NU)!
    expect(store().approveQuote(q.ref, '', NU)).toEqual({ ok: true })
    expect(quote(VOLLEDIG)).toMatchObject({ status: 'goedgekeurd', approved_by: 'Medewerker (demo)', approved_at: NU })
    expect(store().sendQuote(q.ref, NU)).toEqual({ ok: true })
    expect(quote(VOLLEDIG)).toMatchObject({ status: 'verzonden', sent_at: NU, valid_until: '2027-01-12' })
    expect(inquiry(VOLLEDIG).status).toBe('offerte_klaar')
    // Verzonden is verzonden: niet nog een keer goedkeuren of aanpassen.
    expect(store().approveQuote(q.ref, '', NU).ok).toBe(false)
    expect(store().addAdjustment(q.ref, { label: 'Korting', cents: -1000, reason: 'Te laat' }, NU).ok).toBe(false)
  })
})

describe('B5: een blokkade vraagt een schriftelijke reden', () => {
  it('goedkeuren zonder reden kan niet als er een blokkade is', () => {
    const q = store().startReview(ZONDER_AANTAL, NU)!
    const result = store().approveQuote(q.ref, '   ', NU)
    expect(result).toEqual({ ok: false, error: 'Er is een blokkade. Schrijf op waarom je toch goedkeurt.' })
    expect(quote(ZONDER_AANTAL).status).toBe('concept')
  })

  it('met een reden kan het wel, en de uitzondering staat bij de offerte en in het logboek', () => {
    const q = store().startReview(ZONDER_AANTAL, NU)!
    expect(store().approveQuote(q.ref, 'Klant belde: 6 kippen, past in het Familiehok', NU).ok).toBe(true)
    expect(quote(ZONDER_AANTAL).exception_reason).toBe('Klant belde: 6 kippen, past in het Familiehok')
    expect(laatsteLog().detail).toContain('Uitzondering bij een blokkade: Klant belde')
  })

  it('tegenhouden kan alleen met een reden', () => {
    const q = store().startReview(ZONDER_AANTAL, NU)!
    expect(store().holdQuote(q.ref, '', NU)).toEqual({ ok: false, error: 'Schrijf op waarom je de offerte tegenhoudt.' })
    expect(store().holdQuote(q.ref, 'Aantal kippen ontbreekt, eerst navragen', NU).ok).toBe(true)
    expect(quote(ZONDER_AANTAL)).toMatchObject({ status: 'tegengehouden', hold_reason: 'Aantal kippen ontbreekt, eerst navragen' })
    expect(laatsteLog()).toMatchObject({ actor: 'medewerker', action: 'offerte tegengehouden' })
  })
})

describe('B4: prijs of korting aanpassen alleen met reden', () => {
  it('weigert een korting zonder reden', () => {
    const q = store().startReview(VOLLEDIG, NU)!
    const voor = quote(VOLLEDIG).price
    expect(store().addAdjustment(q.ref, { label: 'Korting', cents: -2500, reason: '' }, NU)).toEqual({
      ok: false,
      error: 'Schrijf op waarom je de prijs aanpast.',
    })
    expect(quote(VOLLEDIG).price).toEqual(voor)
  })

  it('met reden komt de korting als aparte regel in de prijs, en het logboek noemt oud en nieuw', () => {
    const q = store().startReview(VOLLEDIG, NU)!
    expect(store().addAdjustment(q.ref, { label: 'Korting', cents: -2500, reason: 'Kleine kras op het dak' }, NU).ok).toBe(true)
    const price = quote(VOLLEDIG).price
    const verwacht = priceConfiguration(inquiry(VOLLEDIG).config, {
      adjustments: [{ label: 'Korting', cents: -2500, reason: 'Kleine kras op het dak' }],
    })
    expect(price).toEqual(verwacht)
    expect(laatsteLog().detail).toBe(
      `Korting ${formatEuro(-2500)} exclusief btw. Totaal van ${formatEuro(87991)} naar ${verwacht.ok ? formatEuro(verwacht.breakdown.total_incl_cents) : ''}. Reden: Kleine kras op het dak`,
    )
  })

  it('weigert een korting die het totaal onder nul brengt', () => {
    const q = store().startReview(VOLLEDIG, NU)!
    expect(store().addAdjustment(q.ref, { label: 'Korting', cents: -99_999_00, reason: 'Test' }, NU)).toEqual({
      ok: false,
      error: 'Dan komt het totaal onder nul.',
    })
  })

  it('een ontbrekende prijs los je op met een handmatige prijs met reden, en pas dan kun je goedkeuren', () => {
    useStudioStore.getState().setDesign({ ...BASIS, materials: { ...BASIS.materials, color: 'op_maat' } }, 'configurator')
    const eigen = store().submitInquiry({ contact: VERZONNEN_CONTACT, consent: { processing: true, contact: true, share_chat: false } })
    const q = store().startReview(eigen.ref, NU)!
    expect(store().approveQuote(q.ref, '', NU).ok).toBe(false)
    expect(store().setManualPrice(q.ref, 'DEMO-KLEUR-MAAT', 6000, '', NU).ok).toBe(false)
    expect(store().setManualPrice(q.ref, 'DEMO-KLEUR-MAAT', 6000, 'Prijs van de schilder', NU).ok).toBe(true)
    // Zelfde uitkomst als golden case G12 (handmatige prijs van € 60,00).
    const g12 = GOLDEN_CASES.find((g) => g.id === 'G12')!
    const price = quoteFor(store().quotes, eigen.ref)!.price
    expect(price.ok && g12.verwacht.ok && price.breakdown.total_incl_cents === g12.verwacht.totaal_incl).toBe(true)
    expect(store().approveQuote(q.ref, '', NU).ok).toBe(true)
  })
})

describe('bedragen intypen', () => {
  it.each([
    ['25', 2500],
    ['25,5', 2550],
    ['25,50', 2550],
    ['€ 25,50', 2550],
    ['1.250,00', 125000],
    ['25.50', 2550],
  ])('leest "%s" als %i cent', (tekst, cents) => {
    expect(parseEuro(tekst)).toBe(cents)
  })

  it.each(['', 'abc', '-5', '25,555', '1,2,3'])('weigert "%s"', (tekst) => {
    expect(parseEuro(tekst)).toBeNull()
  })
})

describe('inbox en controleweergave', () => {
  it('de inbox toont beide aanvragen met status, de blokkade en de prijs', () => {
    openPagina('/medewerker')
    const lijst = screen.getByRole('list', { name: 'Aanvragen' })
    const items = within(lijst).getAllByRole('listitem')
    expect(items).toHaveLength(2)
    const zonder = items.find((li) => li.textContent?.includes(ZONDER_AANTAL))!
    expect(zonder).toHaveTextContent('Familiehok, nog niet opgegeven')
    expect(zonder).toHaveTextContent('1 blokkade')
    expect(zonder).toHaveTextContent('Nieuw')
    const volledig = items.find((li) => li.textContent?.includes(VOLLEDIG))!
    expect(volledig).toHaveTextContent('Starterhok, 4 kippen')
    expect(volledig).toHaveTextContent(/€\s879,91/)
  })

  it('de controleweergave toont klantvraag, onderdelen, prijsopbouw en meldingen bij elkaar', () => {
    openPagina(`/medewerker/aanvraag/${ZONDER_AANTAL}`)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(ZONDER_AANTAL)
    const klantvraag = screen.getByRole('region', { name: 'Klantvraag' })
    expect(klantvraag).toHaveTextContent('Hoeveel kippen weten we nog niet.')
    const onderdelen = screen.getByRole('region', { name: 'Gekozen onderdelen' })
    expect(within(onderdelen).getByText('Aantal kippen').nextElementSibling).toHaveTextContent('nog niet opgegeven')
    expect(screen.getByRole('region', { name: 'Prijsopbouw' })).toHaveTextContent('Totaal inclusief btw')
    expect(screen.getByText('Het aantal kippen ontbreekt. Daardoor is niet gecontroleerd of het hok groot genoeg is.')).toBeInTheDocument()
    expect(screen.getByText('Niet gecontroleerd')).toBeInTheDocument()
    // Openen maakt het concept.
    expect(screen.getByText('Concept')).toBeInTheDocument()
    expect(inquiry(ZONDER_AANTAL).status).toBe('in_behandeling')
  })

  it('leerdoel 2: de aanvraag zonder aantal kippen houd je tegen, alleen met reden', async () => {
    const user = userEvent.setup()
    openPagina(`/medewerker/aanvraag/${ZONDER_AANTAL}`)
    expect(screen.getByLabelText('Reden (nodig, want er is een blokkade)')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Goedkeuren' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Er is een blokkade. Schrijf op waarom je toch goedkeurt.')
    await user.click(screen.getByRole('button', { name: 'Tegenhouden' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Schrijf op waarom je de offerte tegenhoudt.')

    await user.type(screen.getByLabelText('Reden (nodig, want er is een blokkade)'), 'Aantal kippen ontbreekt, eerst navragen')
    await user.click(screen.getByRole('button', { name: 'Tegenhouden' }))
    expect(await screen.findByText('Tegengehouden. Reden: Aantal kippen ontbreekt, eerst navragen')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Verzenden/ })).not.toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Logboek' })).getByText('Offerte tegengehouden')).toBeInTheDocument()
  })

  it('goedkeuren, verzenden en de klant ziet de status veranderen tot "Offerte klaar" met de offerteprijs', async () => {
    const user = userEvent.setup()
    const klant = () => {
      const { unmount } = openPagina(`/offerte/${VOLLEDIG}`)
      const huidige = screen.getByRole('listitem', { current: 'step' }).textContent
      const label = screen.queryByRole('region', { name: 'Offerteprijs' }) ? 'Offerteprijs' : 'Indicatieprijs'
      unmount()
      return { huidige, label }
    }

    expect(klant()).toEqual({ huidige: '● Ontvangen (nu)', label: 'Indicatieprijs' })

    const { unmount } = openPagina(`/medewerker/aanvraag/${VOLLEDIG}`)
    await user.click(screen.getByRole('button', { name: 'Goedkeuren' }))
    expect(await screen.findByText(/Goedgekeurd door Medewerker \(demo\)/)).toBeInTheDocument()
    unmount()
    expect(klant()).toEqual({ huidige: '● In behandeling (nu)', label: 'Indicatieprijs' })

    openPagina(`/medewerker/aanvraag/${VOLLEDIG}`)
    await user.click(screen.getByRole('button', { name: 'Verzenden (demo)' }))
    expect(await screen.findByText(/^Verzonden op .+Er is geen e-mail verstuurd\.$/)).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Bekijk wat de klant ziet' }))

    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(/^Offerte OF-\d{4}-0001$/)
    expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent('Offerte klaar')
    expect(screen.getByTestId('prijs-totaal').textContent).toBe(formatEuro(87991))
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Klant' })).toBeChecked())
  })

  it('een korting met reden: de medewerker ziet de reden, de klant alleen de regel', async () => {
    const user = userEvent.setup()
    const { unmount } = openPagina(`/medewerker/aanvraag/${VOLLEDIG}`)
    await user.click(screen.getByText('Prijs aanpassen'))
    await user.type(screen.getByLabelText('Bedrag exclusief btw'), '25')
    await user.click(screen.getByRole('button', { name: 'Toevoegen' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Schrijf op waarom je de prijs aanpast.')

    await user.type(screen.getByLabelText('Reden', { selector: '#aanpassing-reden' }), 'Kleine kras op het dak')
    await user.click(screen.getByRole('button', { name: 'Toevoegen' }))
    const opbouw = screen.getByRole('region', { name: 'Prijsopbouw' })
    expect(opbouw).toHaveTextContent('Korting')
    expect(opbouw).toHaveTextContent('Reden: Kleine kras op het dak')

    await user.click(screen.getByRole('button', { name: 'Goedkeuren' }))
    await user.click(await screen.findByRole('button', { name: 'Verzenden (demo)' }))
    unmount()

    openPagina(`/offerte/${VOLLEDIG}`)
    const prijs = screen.getByRole('region', { name: 'Offerteprijs' })
    expect(prijs).toHaveTextContent('Korting')
    expect(prijs).not.toHaveTextContent('Kleine kras')
    expect(prijs).toHaveTextContent(/Korting-€\s25,00/)
  })

  it('het logboek toont alles wat er gebeurd is, nieuwste bovenaan', async () => {
    const q = store().startReview(ZONDER_AANTAL, NU)!
    store().holdQuote(q.ref, 'Aantal kippen navragen', '2026-12-13T10:05:00Z')
    openPagina('/medewerker/logboek')
    expect(screen.getByRole('heading', { level: 1, name: 'Logboek' })).toBeInTheDocument()
    const regels = within(screen.getByRole('main')).getAllByRole('listitem').map((li) => li.textContent ?? '')
    expect(regels[0]).toContain('Offerte tegengehouden')
    expect(regels[1]).toContain('Concept-offerte gemaakt')
    expect(regels.at(-1)).toContain('Aanvraag ingediend')
  })
})

describe('beheer', () => {
  it('toont de prijslijst met versie en datum, en het onderdeel zonder prijs', () => {
    openPagina('/beheer')
    expect(screen.getByText('demo_testprijzen_2026_12@1')).toBeInTheDocument()
    expect(screen.getByText('1 december 2026')).toBeInTheDocument()
    expect(screen.getByText('10 december 2026')).toBeInTheDocument()
    const kleur = screen.getByRole('rowheader', { name: 'Kleur op maat' }).closest('tr')!
    expect(kleur).toHaveTextContent('geen prijs')
  })

  it('de beheerder kiest de welzijnsregels, dat telt voor nieuwe ontwerpen en staat in het logboek', async () => {
    const user = userEvent.setup()
    openPagina('/beheer')
    expect(screen.getByRole('radio', { name: /3 m² ren.*\(actief\)/ })).toBeChecked()
    expect(screen.getByText('Ren minimaal 3 m² per kip, nachthok minimaal 1 m² per 3 kippen.')).toBeInTheDocument()
    await user.click(screen.getByRole('radio', { name: /2 m² ren/ }))
    expect(store().welfareSet).toBe('welzijn_vlaanderen_v1')
    expect(laatsteLog()).toMatchObject({ actor: 'beheerder', action: 'welzijnsregels gewijzigd' })
    // Een bestaande aanvraag houdt de controle van het moment van aanvragen.
    expect(inquiry(VOLLEDIG).welfare_set).toBe('welzijn_zorgboeren_v1')
  })

  it('het dashboard zegt eerlijk dat er geen nulmeting is en telt alleen wat er in deze browser gebeurde', () => {
    openPagina('/beheer')
    const cijfers = screen.getByRole('region', { name: 'Cijfers' })
    expect(cijfers).toHaveTextContent('Er is nog geen nulmeting.')
    expect(within(cijfers).getByRole('rowheader', { name: 'Aanvragen' }).nextElementSibling).toHaveTextContent('2')
    expect(within(cijfers).getByRole('rowheader', { name: 'Offertes verzonden' }).nextElementSibling).toHaveTextContent('0')
  })
})

describe('menu van de medewerker', () => {
  it('heeft Aanvragen en Logboek', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    openPagina('/medewerker')
    const menu = screen.getByRole('navigation', { name: 'Hoofdmenu' })
    expect(within(menu).getAllByRole('link').map((a) => a.textContent)).toEqual(['Aanvragen', 'Logboek', 'Testverslag', 'Over dit project'])
  })
})
