import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import App from '../App'
import { demoProvider, emptySession, runChatTurn } from '../ai'
import { useDemoStore } from '../app/demoStore'
import { resetStudio, useStudioStore } from '../app/studioStore'
import { DEFAULT_WELFARE_SET, defaultConfiguration, formatEuro, priceConfiguration, type Configuration } from '../core'
import { BASIS } from '../core/golden/prijs.golden'
import { VERZONNEN_CONTACT } from './AanvraagPage'

function openPagina(pad: string) {
  window.location.hash = `#${pad}`
  return render(<App />)
}

function totaal(config: Configuration): string {
  const result = priceConfiguration(config)
  if (!result.ok) throw new Error('Dit ontwerp hoort een prijs te hebben')
  return formatEuro(result.breakdown.total_incl_cents)
}

beforeEach(() => {
  localStorage.clear()
  resetStudio()
  useDemoStore.setState({ role: 'klant' })
  window.location.hash = '#/'
})

describe('B1: de prijs is in chat, configurator en offerte op de cent gelijk', () => {
  it('voor een ontwerp met 6 kippen in het Starterhok', async () => {
    const config = defaultConfiguration('DEMO-STARTER', 6)
    const verwacht = totaal(config)

    // Chat: de assistent noemt de prijs uit get_price.
    const session = { ...emptySession(), config }
    const chat = await runChatTurn(demoProvider, { message: 'Wat kost het?', history: [], session, welfareSet: DEFAULT_WELFARE_SET })
    expect(chat.assistant.blocked).toBe(false)
    expect(chat.assistant.text).toContain(verwacht)

    // Configurator.
    useStudioStore.getState().setDesign(config, 'configurator')
    const { unmount } = openPagina('/samenstellen')
    expect(screen.getByTestId('prijs-totaal').textContent).toBe(verwacht)
    unmount()

    // Offerte (aanvraagpagina met indicatieprijs).
    const inquiry = useStudioStore.getState().submitInquiry({
      contact: VERZONNEN_CONTACT,
      consent: { processing: true, contact: true, share_chat: false },
    })
    openPagina(`/offerte/${inquiry.ref}`)
    expect(screen.getByTestId('prijs-totaal').textContent).toBe(verwacht)
  })

  it('ook als je het voorstel uit de chat opent in de configurator', async () => {
    const user = userEvent.setup()
    openPagina('/advies')

    expect(screen.getByText('Je praat met een AI-assistent. Een medewerker controleert je offerte.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '4 kippen' }))
    expect(await screen.findByText(/Genoteerd: 4 kippen\./)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Maak meteen een voorstel' }))

    const kaartPrijs = (await screen.findByTestId('kaart-prijs')).textContent
    expect(kaartPrijs).toMatch(/€/)
    expect(screen.getAllByText('AI-demo').length).toBeGreaterThan(1)

    await user.click(screen.getByRole('button', { name: 'Open in de configurator' }))
    expect(await screen.findByText('Dit ontwerp komt uit het advies van de AI-demo. Je kunt alles aanpassen.')).toBeInTheDocument()
    expect(screen.getByTestId('prijs-totaal').textContent).toBe(kaartPrijs)
  })
})

describe('configurator', () => {
  it('meldt dat het aantal kippen ontbreekt en welke regels daardoor niet gecontroleerd zijn', () => {
    openPagina('/samenstellen')
    expect(screen.getByLabelText('Aantal kippen')).toHaveValue(null)
    expect(screen.getByText(/Het aantal kippen ontbreekt\. Daardoor is niet gecontroleerd/)).toBeInTheDocument()
    expect(screen.getByText('Niet gecontroleerd')).toBeInTheDocument()
  })

  it('rekent direct mee als je het aantal kippen invult', async () => {
    const user = userEvent.setup()
    openPagina('/samenstellen')
    await user.type(screen.getByLabelText('Aantal kippen'), '2')
    expect(useStudioStore.getState().design?.animal_profile.count).toBe(2)
    expect(screen.queryByText('Niet gecontroleerd')).not.toBeInTheDocument()
    expect(screen.getByText(/^Indicatieprijs: .+\. Meldingen: 1 tip\.$/)).toHaveClass('sr-only')
  })

  it('toont geen bedrag als een prijs ontbreekt, en noemt wat ontbreekt', () => {
    useStudioStore.getState().setDesign({ ...BASIS, materials: { ...BASIS.materials, color: 'op_maat' } }, 'configurator')
    openPagina('/samenstellen?stap=4')
    expect(screen.queryByTestId('prijs-totaal')).not.toBeInTheDocument()
    const prijs = screen.getByRole('region', { name: 'Indicatieprijs' })
    expect(within(prijs).getByText('Nog geen prijs')).toBeInTheDocument()
    expect(within(prijs).getByText(/Voor "Kleur op maat" \(DEMO-KLEUR-MAAT\) staat geen prijs/)).toBeInTheDocument()
  })

  it('past een herstelvoorstel uit de regelmotor toe met één klik', async () => {
    const user = userEvent.setup()
    useStudioStore.getState().setDesign({ ...BASIS, animal_profile: { count: 6, size_class: 'standard' } }, 'configurator')
    openPagina('/samenstellen?stap=5')
    await user.click(screen.getByRole('button', { name: 'Kies 2 nestkasten' }))
    expect(useStudioStore.getState().design?.parts.nest_boxes).toBe(2)
    expect(screen.queryByRole('button', { name: 'Kies 2 nestkasten' })).not.toBeInTheDocument()
  })

  it('toont zonder WebGL de plattegrond, en prijs en meldingen blijven werken (B9)', () => {
    openPagina('/samenstellen')
    expect(screen.getByRole('button', { name: '3D' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Plattegrond' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText(/Je browser kan geen 3D tonen/)).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Schets van je hok van bovenaf/ })).toBeInTheDocument()
    expect(screen.getByTestId('prijs-totaal')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Binnenkant' })).toBeDisabled()
  })

  it('heeft zeven stappen in vaste volgorde en de stap staat in het adres', async () => {
    const user = userEvent.setup()
    openPagina('/samenstellen')
    expect(screen.getByRole('heading', { name: 'Stap 1 van 7: Model en kippen' })).toBeInTheDocument()
    const stappen = within(screen.getByRole('navigation', { name: 'Stappen' })).getAllByRole('button')
    expect(stappen.map((b) => b.textContent)).toEqual([
      '1. Model en kippen',
      '2. Ren',
      '3. Nachthok',
      '4. Dak en kleur',
      "5. Inrichting en extra's",
      '6. Bezorging en montage',
      '7. Overzicht',
    ])
    await user.click(screen.getByRole('button', { name: 'Volgende: ren' }))
    expect(await screen.findByRole('heading', { name: 'Stap 2 van 7: Ren' })).toBeInTheDocument()
    expect(window.location.hash).toBe('#/samenstellen?stap=2')
    // Het gaas hoort bij de ren.
    expect(screen.getByRole('radio', { name: /Gaas zwaar/ })).toBeInTheDocument()
  })
})

describe('aanvraag en offertepagina', () => {
  it('vraagt om toestemming en toont daarna de bevestiging met referentienummer', async () => {
    const user = userEvent.setup()
    useStudioStore.getState().setDesign(BASIS, 'configurator')
    openPagina('/aanvraag')

    expect(screen.getByText('Dit is een demo. Vul geen echte gegevens in.')).toBeInTheDocument()
    expect(screen.getByLabelText('E-mail')).toHaveValue(VERZONNEN_CONTACT.email)

    await user.click(screen.getByRole('button', { name: 'Aanvraag versturen (demo)' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Er zijn nog 2 punten om aan te passen')

    await user.click(screen.getByLabelText('Je mag mijn aanvraag verwerken om een offerte te maken.'))
    await user.click(screen.getByLabelText('Je mag contact met me opnemen over deze offerte.'))
    await user.click(screen.getByRole('button', { name: 'Aanvraag versturen (demo)' }))

    expect(await screen.findByText(/Je aanvraag is ontvangen\. Je referentienummer is HS-\d{4}-1001\./)).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Aanvraag HS-\d{4}-1001$/)
    expect(screen.getByRole('region', { name: 'Indicatieprijs' })).toBeInTheDocument()
    expect(screen.getByText(/Er is nog geen offerte\./)).toBeInTheDocument()
    expect(screen.getByTestId('prijs-totaal').textContent).toBe(totaal(BASIS))

    const inquiry = useStudioStore.getState().inquiries[0]!
    expect(inquiry.status).toBe('ontvangen')
    expect(useStudioStore.getState().audit.at(-1)).toMatchObject({ actor: 'klant', action: 'aanvraag ingediend', ref: inquiry.ref })
  })

  it('laat een aanvraag zonder aantal kippen toe, met de melding erbij (B5)', async () => {
    useStudioStore.getState().setDesign(defaultConfiguration('DEMO-STARTER', null), 'configurator')
    openPagina('/aanvraag')
    expect(screen.getByText('Het aantal kippen ontbreekt. Een medewerker vraagt dat bij je na.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Aanvraag versturen (demo)' })).toBeEnabled()
  })

  it('toont "offerteprijs" pas als een medewerker de offerte heeft verzonden (FR-404)', () => {
    useStudioStore.getState().setDesign(BASIS, 'configurator')
    const inquiry = useStudioStore.getState().submitInquiry({
      contact: VERZONNEN_CONTACT,
      consent: { processing: true, contact: true, share_chat: false },
    })
    const prijs = priceConfiguration(BASIS)
    if (!prijs.ok) throw new Error('verwacht een prijs')

    for (const status of ['concept', 'goedgekeurd'] as const) {
      useStudioStore.setState({
        quotes: [{ ref: 'OF-1', inquiry_ref: inquiry.ref, status, created_at: inquiry.created_at, price: prijs.breakdown, approved_by: null, approved_at: null, valid_until: null }],
      })
      const { unmount } = openPagina(`/offerte/${inquiry.ref}`)
      expect(screen.getByRole('region', { name: 'Indicatieprijs' })).toBeInTheDocument()
      unmount()
    }

    useStudioStore.setState({
      quotes: [
        {
          ref: 'OF-2026-0001',
          inquiry_ref: inquiry.ref,
          status: 'verzonden',
          created_at: inquiry.created_at,
          price: prijs.breakdown,
          approved_by: 'Medewerker (demo)',
          approved_at: '2026-12-11T09:00:00Z',
          valid_until: '2027-01-10',
        },
      ],
    })
    openPagina(`/offerte/${inquiry.ref}`)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Offerte OF-2026-0001')
    expect(screen.getByRole('region', { name: 'Offerteprijs' })).toBeInTheDocument()
    expect(screen.getByText(/Geldig tot 10 januari 2027/)).toBeInTheDocument()
  })

  it('zegt eerlijk dat een onbekende aanvraag niet bestaat', () => {
    openPagina('/offerte/HS-2026-9999')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Aanvraag niet gevonden')
  })

  it('zet de demo na resetten helemaal terug', async () => {
    useStudioStore.getState().setDesign(BASIS, 'configurator')
    useStudioStore.getState().submitInquiry({ contact: VERZONNEN_CONTACT, consent: { processing: true, contact: true, share_chat: false } })
    const { resetDemo } = await import('../app/demoStore')
    resetDemo()
    await waitFor(() => expect(useStudioStore.getState().inquiries).toEqual([]))
    expect(useStudioStore.getState().design).toBeNull()
  })
})

describe('Hok-Studio: de 3D-studio en de stappen werken op hetzelfde ontwerp', () => {
  it('een nestkast uit de bibliotheek telt mee in stap 4 en in de prijs, en ongedaan maken zet hem terug', async () => {
    const user = userEvent.setup()
    useStudioStore.getState().setDesign(defaultConfiguration('DEMO-STARTER', 4), 'configurator')
    openPagina('/samenstellen?stap=5')
    const prijsVoor = screen.getByTestId('prijs-totaal').textContent
    expect(screen.getByLabelText('Nestkasten')).toHaveValue(2)

    await user.click(screen.getByRole('button', { name: /Nestkast toevoegen/ }))
    expect(screen.getByLabelText('Nestkasten')).toHaveValue(3)
    expect(screen.getByTestId('prijs-totaal').textContent).not.toBe(prijsVoor)

    await user.click(screen.getByRole('button', { name: 'Ongedaan maken' }))
    expect(screen.getByLabelText('Nestkasten')).toHaveValue(2)
    expect(screen.getByTestId('prijs-totaal').textContent).toBe(prijsVoor)

    await user.click(screen.getByRole('button', { name: 'Opnieuw doen' }))
    expect(screen.getByLabelText('Nestkasten')).toHaveValue(3)
  })

  it('ongedaan maken werkt ook voor een keuze in de stappen', async () => {
    const user = userEvent.setup()
    useStudioStore.getState().setDesign(defaultConfiguration('DEMO-STARTER', 4), 'configurator')
    openPagina('/samenstellen?stap=4')
    await user.click(screen.getByRole('radio', { name: /Dak met isolatie/ }))
    expect(useStudioStore.getState().design?.materials.roof).toBe('insulated')
    await user.keyboard('{Control>}z{/Control}')
    expect(useStudioStore.getState().design?.materials.roof).toBe('standard')
  })

  it('een extra kan maar één keer, en de bibliotheek biedt alleen onderdelen uit de prijslijst', async () => {
    const user = userEvent.setup()
    useStudioStore.getState().setDesign(defaultConfiguration('DEMO-STARTER', 4), 'configurator')
    openPagina('/samenstellen?stap=5')
    await user.click(screen.getByRole('button', { name: /Automatische deuropener toevoegen/ }))
    expect(useStudioStore.getState().design?.extras).toEqual(['DEMO-AUTO'])
    expect(screen.getByRole('button', { name: /Automatische deuropener toevoegen/ })).toBeDisabled()
    const groep = screen.getByText('Onderdelen').parentElement!
    expect(within(groep).getAllByRole('button').map((b) => b.getAttribute('aria-label')?.split(' toevoegen')[0])).toEqual([
      'Nestkast',
      'Zitstok',
      'Roofdierveilig slot',
      'Automatische deuropener',
    ])
  })

  it('de bibliotheek staat alleen bij de inrichting', () => {
    useStudioStore.getState().setDesign(defaultConfiguration('DEMO-STARTER', 4), 'configurator')
    for (const stap of [1, 2, 3, 4, 6, 7]) {
      const { unmount } = openPagina(`/samenstellen?stap=${stap}`)
      expect(screen.queryByRole('button', { name: /Nestkast toevoegen/ })).not.toBeInTheDocument()
      unmount()
    }
    openPagina('/samenstellen?stap=5')
    expect(screen.getByRole('button', { name: /Nestkast toevoegen/ })).toBeInTheDocument()
  })
})

describe('stap Nachthok: de plek van het nachthok', () => {
  it('kies je met knoppen per kant, de prijs verandert niet en ongedaan maken werkt', async () => {
    const user = userEvent.setup()
    const config = defaultConfiguration('DEMO-STARTER', 4)
    useStudioStore.getState().setDesign(config, 'configurator')
    openPagina('/samenstellen?stap=3')
    const prijsVoor = screen.getByTestId('prijs-totaal').textContent
    expect(screen.getByRole('radio', { name: 'Links' })).toBeChecked()
    expect(screen.getByText('Links naast de ren, achterkanten gelijk')).toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: 'Achter' }))
    expect(useStudioStore.getState().design?.placement).toEqual({ mode: 'langs', side: 'achter', offset: 0 })
    expect(screen.getByText('Achter de ren, linkerkanten gelijk')).toBeInTheDocument()
    expect(screen.getByTestId('prijs-totaal').textContent).toBe(prijsVoor)
    // De plattegrond tekent dezelfde plek, met de nieuwe buitenmaat.
    expect(screen.getByRole('img', { name: /achter de ren, linkerkanten gelijk\. Samen 2 × 4,2 m\./ })).toBeInTheDocument()

    await user.keyboard('{Control>}z{/Control}')
    expect(useStudioStore.getState().design?.placement).toBeUndefined()
    expect(screen.getByRole('radio', { name: 'Links' })).toBeChecked()
  })

  it('kan het nachthok in de ren zetten en verschuiven langs de kant', async () => {
    const user = userEvent.setup()
    useStudioStore.getState().setDesign(defaultConfiguration('DEMO-STARTER', 4), 'configurator')
    openPagina('/samenstellen?stap=3')
    await user.click(screen.getByRole('radio', { name: /^In de ren/ }))
    expect(useStudioStore.getState().design?.placement).toEqual({ mode: 'binnen', side: 'links', offset: 0 })
    expect(screen.getByRole('radio', { name: 'Links' })).toBeChecked()

    const schuif = screen.getByRole('slider', { name: 'Verschuiven langs de ren' })
    expect(schuif).toHaveAttribute('max', '2200')
    fireEvent.change(schuif, { target: { value: '1000' } })
    expect(useStudioStore.getState().design?.placement).toEqual({ mode: 'binnen', side: 'links', offset: 1000 })
    expect(screen.getByText('In de ren, tegen de linkerkant, 1 m van de achterkant')).toBeInTheDocument()
    expect(schuif).toHaveAttribute('aria-valuetext', '1 m van de achterkant')
  })

  it('"In de ren" kan niet als de ren te klein is, en zegt waarom', () => {
    const config = defaultConfiguration('DEMO-STARTER', 4)
    useStudioStore.getState().setDesign({ ...config, dimensions: { ...config.dimensions, run: { w: 1000, d: 1000 } } }, 'configurator')
    openPagina('/samenstellen?stap=3')
    expect(screen.getByRole('radio', { name: /^In de ren/ })).toBeDisabled()
    expect(screen.getByText(/Past niet: de ren is te klein\. Voor de kipdeur moet 0,6 m vrij blijven voor de loopplank\./)).toBeInTheDocument()
  })

  it('wordt de ren te klein, dan staat het nachthok weer naast de ren en dat staat erbij', () => {
    const config = defaultConfiguration('DEMO-STARTER', 4)
    useStudioStore
      .getState()
      .setDesign({ ...config, dimensions: { ...config.dimensions, run: { w: 1500, d: 3000 } }, placement: { mode: 'binnen', side: 'links', offset: 0 } }, 'configurator')
    openPagina('/samenstellen?stap=3')
    expect(screen.getByText('Links naast de ren, achterkanten gelijk')).toBeInTheDocument()
    expect(screen.getByText('Het nachthok past niet meer in de ren. Het staat nu naast de ren.')).toBeInTheDocument()
  })

  it('de aanvraag en de offertepagina tonen dezelfde plek en buitenmaat', async () => {
    const config = { ...defaultConfiguration('DEMO-STARTER', 4), placement: { mode: 'langs' as const, side: 'achter' as const, offset: 0 } }
    useStudioStore.getState().setDesign(config, 'configurator')
    const { unmount } = openPagina('/aanvraag')
    expect(screen.getByText('Achter de ren, linkerkanten gelijk')).toBeInTheDocument()
    expect(screen.getByText('2 × 4,2 m')).toBeInTheDocument()
    unmount()

    const inquiry = useStudioStore.getState().submitInquiry({ contact: VERZONNEN_CONTACT, consent: { processing: true, contact: true, share_chat: false } })
    expect(inquiry.config.placement).toEqual(config.placement)
    openPagina(`/offerte/${inquiry.ref}`)
    expect(screen.getByText('Achter de ren, linkerkanten gelijk')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Plek van het nachthok: achter de ren, linkerkanten gelijk\. Samen 2 × 4,2 m\./ })).toBeInTheDocument()
  })
})
