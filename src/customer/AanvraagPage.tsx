import { useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useStudioStore, type ContactDetails } from '../app/studioStore'
import { usePageTitle } from '../app/usePageTitle'
import { hasValidCount, priceConfiguration, validateConfiguration } from '../core'
import { meldingenSamenvatting } from '../ui/Meldingen'
import { OntwerpSamenvatting } from '../ui/OntwerpSamenvatting'
import { PrijsPaneel } from '../ui/Prijs'

/** Verzonnen gegevens. Het e-mailadres gebruikt example.com, een domein dat hiervoor bedoeld is. */
export const VERZONNEN_CONTACT: ContactDetails = {
  name: 'Sam de Vries',
  email: 'sam.devries@example.com',
  phone: '',
  postcode: '1234 AB',
  note: '',
}

type Fouten = Partial<Record<'name' | 'email' | 'postcode' | 'processing' | 'contact', string>>

const VELD_IDS: Record<keyof Fouten, string> = {
  name: 'aanvraag-naam',
  email: 'aanvraag-email',
  postcode: 'aanvraag-postcode',
  processing: 'toestemming-verwerking',
  contact: 'toestemming-contact',
}

function controleer(contact: ContactDetails, consent: { processing: boolean; contact: boolean }): Fouten {
  const fouten: Fouten = {}
  if (!contact.name.trim()) fouten.name = 'Vul een naam in.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email.trim())) fouten.email = 'Vul een e-mailadres in, zoals naam@example.com.'
  if (!contact.postcode.trim()) fouten.postcode = 'Vul een postcode in.'
  if (!consent.processing) fouten.processing = 'Geef toestemming om je aanvraag te verwerken.'
  if (!consent.contact) fouten.contact = 'Geef toestemming om contact met je op te nemen over de offerte.'
  return fouten
}

export function AanvraagPage() {
  usePageTitle('Offerte aanvragen')
  const navigate = useNavigate()
  const design = useStudioStore((s) => s.design)
  const welfareSet = useStudioStore((s) => s.welfareSet)
  const heeftChat = useStudioStore((s) => s.chat.messages.length > 0)
  const submitInquiry = useStudioStore((s) => s.submitInquiry)
  const [contact, setContact] = useState<ContactDetails>(VERZONNEN_CONTACT)
  const [consent, setConsent] = useState({ processing: false, contact: false, share_chat: false })
  const [fouten, setFouten] = useState<Fouten>({})
  const foutenRef = useRef<HTMLDivElement>(null)

  const price = useMemo(() => (design ? priceConfiguration(design) : null), [design])
  const validation = useMemo(() => (design ? validateConfiguration(design, { welfareSet }) : null), [design, welfareSet])

  if (!design || !price || !validation) {
    return (
      <div className="max-w-2xl space-y-4">
        <h1 className="text-3xl font-bold">Offerte aanvragen</h1>
        <p>Je hebt nog geen ontwerp. Stel eerst een hok samen of vraag advies aan de assistent.</p>
        <div className="flex flex-wrap gap-3">
          <Link to="/samenstellen" className="btn btn-primary">
            Zelf samenstellen
          </Link>
          <Link to="/advies" className="btn">
            Help me kiezen
          </Link>
        </div>
      </div>
    )
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    const gevonden = controleer(contact, consent)
    setFouten(gevonden)
    if (Object.keys(gevonden).length > 0) {
      requestAnimationFrame(() => foutenRef.current?.focus())
      return
    }
    const inquiry = submitInquiry({ contact, consent })
    navigate(`/offerte/${inquiry.ref}`, { state: { nieuw: true } })
  }

  const veld = (key: 'name' | 'email' | 'phone' | 'postcode', label: string, type = 'text', autoComplete?: string) => {
    const id = key === 'phone' ? 'aanvraag-telefoon' : VELD_IDS[key]
    const fout = key === 'phone' ? undefined : fouten[key]
    return (
      <div className="space-y-1">
        <label htmlFor={id} className="block font-semibold">
          {label}
        </label>
        <input
          id={id}
          type={type}
          value={contact[key]}
          autoComplete={autoComplete}
          aria-invalid={fout ? true : undefined}
          aria-describedby={fout ? `${id}-fout` : undefined}
          onChange={(e) => setContact({ ...contact, [key]: e.target.value })}
          className="min-h-11 w-full rounded-control border border-line bg-surface px-3"
        />
        {fout ? (
          <p id={`${id}-fout`} className="text-sm font-semibold text-block">
            {fout}
          </p>
        ) : null}
      </div>
    )
  }

  const vinkje = (key: 'processing' | 'contact' | 'share_chat', label: string) => {
    const id = key === 'share_chat' ? 'toestemming-chat' : VELD_IDS[key]
    const fout = key === 'share_chat' ? undefined : fouten[key]
    return (
      <div>
        <label className="flex cursor-pointer items-start gap-3">
          <input
            id={id}
            type="checkbox"
            checked={consent[key]}
            onChange={(e) => setConsent({ ...consent, [key]: e.target.checked })}
            aria-invalid={fout ? true : undefined}
            aria-describedby={fout ? `${id}-fout` : undefined}
            className="mt-1 h-5 w-5 shrink-0 accent-[var(--color-accent)]"
          />
          <span>{label}</span>
        </label>
        {fout ? (
          <p id={`${id}-fout`} className="mt-1 text-sm font-semibold text-block">
            {fout}
          </p>
        ) : null}
      </div>
    )
  }

  const foutLijst = Object.entries(fouten) as [keyof Fouten, string][]

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <p className="eyebrow">Klant</p>
        <h1 className="text-3xl font-bold">Offerte aanvragen</h1>
        <p className="max-w-2xl text-muted">
          Een medewerker controleert je ontwerp en de prijs. Pas daarna krijg je een offerte.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <form onSubmit={onSubmit} noValidate className="card min-w-0 space-y-5">
          <div className="rounded-control border border-warn bg-warn-soft p-3 text-sm">
            <p className="font-semibold">Dit is een demo. Vul geen echte gegevens in.</p>
            <p>De velden zijn al ingevuld met verzonnen gegevens. Er wordt niets verstuurd. Alles blijft in je eigen browser.</p>
          </div>

          {foutLijst.length > 0 ? (
            <div ref={foutenRef} tabIndex={-1} role="alert" className="rounded-control border border-block bg-block-soft p-3 text-sm">
              <p className="font-bold text-block">Er {foutLijst.length === 1 ? 'is nog één punt' : `zijn nog ${foutLijst.length} punten`} om aan te passen</p>
              <ul className="mt-1 list-disc pl-5">
                {foutLijst.map(([key, tekst]) => (
                  <li key={key}>
                    <a
                      href={`#${VELD_IDS[key]}`}
                      onClick={(e) => {
                        e.preventDefault()
                        document.getElementById(VELD_IDS[key])?.focus()
                      }}
                    >
                      {tekst}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <fieldset className="space-y-4">
            <legend className="text-lg font-bold">Je gegevens (verzonnen)</legend>
            {veld('name', 'Naam', 'text', 'off')}
            <div className="grid gap-4 sm:grid-cols-2">
              {veld('email', 'E-mail', 'email', 'off')}
              {veld('phone', 'Telefoon (mag leeg)', 'tel', 'off')}
            </div>
            {veld('postcode', 'Postcode', 'text', 'off')}
            <div className="space-y-1">
              <label htmlFor="aanvraag-opmerking" className="block font-semibold">
                Opmerking (mag leeg)
              </label>
              <textarea
                id="aanvraag-opmerking"
                rows={3}
                value={contact.note}
                onChange={(e) => setContact({ ...contact, note: e.target.value })}
                className="w-full rounded-control border border-line bg-surface px-3 py-2"
              />
            </div>
          </fieldset>

          <fieldset className="space-y-3">
            <legend className="text-lg font-bold">Toestemming</legend>
            {vinkje('processing', 'Je mag mijn aanvraag verwerken om een offerte te maken.')}
            {vinkje('contact', 'Je mag contact met me opnemen over deze offerte.')}
            {heeftChat
              ? vinkje('share_chat', 'Je mag mijn gesprek met de assistent meesturen naar de medewerker. Persoonsgegevens zijn daarin afgeschermd.')
              : null}
          </fieldset>

          <button type="submit" className="btn btn-primary">
            Aanvraag versturen (demo)
          </button>
        </form>

        <aside aria-label="Je ontwerp" className="space-y-4">
          <section className="card space-y-3">
            <h2 className="eyebrow">Je ontwerp</h2>
            <OntwerpSamenvatting config={design} />
            <Link to="/samenstellen?stap=6" className="text-sm">
              Ontwerp aanpassen
            </Link>
          </section>
          <PrijsPaneel price={price} kind="indicatieprijs" />
          {validation.blocking > 0 || !hasValidCount(design) ? (
            <section className="card space-y-2 text-sm">
              <h2 className="eyebrow">Meldingen: {meldingenSamenvatting(validation)}</h2>
              {!hasValidCount(design) ? <p>Het aantal kippen ontbreekt. Een medewerker vraagt dat bij je na.</p> : null}
              <p>Je kunt toch aanvragen. De meldingen gaan mee naar de medewerker. Die beslist.</p>
            </section>
          ) : null}
        </aside>
      </div>
    </div>
  )
}
