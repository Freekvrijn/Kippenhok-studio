import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useStudioStore, type ActionResult, type Inquiry, type Quote } from '../app/studioStore'
import { usePageTitle } from '../app/usePageTitle'
import { formatDate, parseEuro } from '../core'
import { Meldingen } from '../ui/Meldingen'
import { OntwerpSamenvatting } from '../ui/OntwerpSamenvatting'
import { PrijslijstRegel, PrijsOpbouw } from '../ui/Prijs'
import { Schets2D } from '../ui/Schets2D'
import { formatDateTime } from '../ui/labels'
import { AuditList } from './Logboek'
import { StatusLabel } from './Status'

const HERKOMST: Record<Inquiry['source'], string> = {
  configurator: 'via de configurator',
  chat: 'via de advies-chat',
  voorbeeld: 'via een voorbeeld',
  seed: 'klaargezet voor de demo',
}

const veldKlasse = 'min-h-11 w-full rounded-control border border-line bg-surface px-3'

function Fout({ id, tekst }: { id: string; tekst: string }) {
  if (!tekst) return null
  return (
    <p id={id} role="alert" className="text-sm font-semibold text-block">
      {tekst}
    </p>
  )
}

/** Prijs voor een onderdeel dat niet in de prijslijst staat. Alleen met reden (B4). */
function HandmatigePrijs({ quote, sku, name }: { quote: Quote; sku: string; name: string }) {
  const setManualPrice = useStudioStore((s) => s.setManualPrice)
  const [bedrag, setBedrag] = useState('')
  const [reden, setReden] = useState('')
  const [fout, setFout] = useState('')
  const id = `handmatig-${sku}`

  function vastzetten() {
    const cents = parseEuro(bedrag)
    if (cents === null) return setFout('Vul een bedrag in, zoals 60,00.')
    const result = setManualPrice(quote.ref, sku, cents, reden)
    setFout(result.ok ? '' : result.error)
  }

  return (
    <fieldset className="space-y-2">
      <legend className="font-semibold">Prijs voor {name}</legend>
      <label htmlFor={`${id}-bedrag`} className="block text-sm">
        Per eenheid, exclusief btw
      </label>
      <input id={`${id}-bedrag`} inputMode="decimal" value={bedrag} onChange={(e) => setBedrag(e.target.value)} className={veldKlasse} />
      <label htmlFor={`${id}-reden`} className="block text-sm">
        Reden
      </label>
      <input id={`${id}-reden`} value={reden} onChange={(e) => setReden(e.target.value)} className={veldKlasse} />
      <Fout id={`${id}-fout`} tekst={fout} />
      <button type="button" className="btn" onClick={vastzetten}>
        Prijs vastzetten
      </button>
    </fieldset>
  )
}

/** Korting of toeslag als aparte regel, altijd met reden (B4, PRD 9.4). */
function PrijsAanpassen({ quote }: { quote: Quote }) {
  const addAdjustment = useStudioStore((s) => s.addAdjustment)
  const [soort, setSoort] = useState<'korting' | 'toeslag'>('korting')
  const [bedrag, setBedrag] = useState('')
  const [reden, setReden] = useState('')
  const [fout, setFout] = useState('')
  const ontbreekt = quote.price.ok ? [] : quote.price.problems.filter((p) => p.kind === 'missing_price')

  function toevoegen() {
    const cents = parseEuro(bedrag)
    if (cents === null || cents === 0) return setFout('Vul een bedrag in, zoals 25,00.')
    const result = addAdjustment(quote.ref, {
      label: soort === 'korting' ? 'Korting' : 'Toeslag',
      cents: soort === 'korting' ? -cents : cents,
      reason: reden,
    })
    if (!result.ok) return setFout(result.error)
    setBedrag('')
    setReden('')
    setFout('')
  }

  return (
    <details className="rounded-control border border-line p-3" open={ontbreekt.length > 0}>
      <summary className="cursor-pointer font-semibold">Prijs aanpassen</summary>
      <div className="mt-3 space-y-5">
        {ontbreekt.map((p) => (
          <HandmatigePrijs key={p.sku} quote={quote} sku={p.sku} name={p.name} />
        ))}
        <fieldset className="space-y-2">
          <legend className="font-semibold">Korting of toeslag</legend>
          <div className="flex gap-4">
            {(['korting', 'toeslag'] as const).map((s) => (
              <label key={s} className="flex cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  name="aanpassing-soort"
                  checked={soort === s}
                  onChange={() => setSoort(s)}
                  className="h-5 w-5 accent-[var(--color-accent)]"
                />
                {s === 'korting' ? 'Korting' : 'Toeslag'}
              </label>
            ))}
          </div>
          <label htmlFor="aanpassing-bedrag" className="block text-sm">
            Bedrag exclusief btw
          </label>
          <input id="aanpassing-bedrag" inputMode="decimal" value={bedrag} onChange={(e) => setBedrag(e.target.value)} className={veldKlasse} />
          <label htmlFor="aanpassing-reden" className="block text-sm">
            Reden
          </label>
          <input id="aanpassing-reden" value={reden} onChange={(e) => setReden(e.target.value)} className={veldKlasse} />
          <Fout id="aanpassing-fout" tekst={fout} />
          <button type="button" className="btn" onClick={toevoegen}>
            Toevoegen
          </button>
        </fieldset>
      </div>
    </details>
  )
}

/** Goedkeuren of tegenhouden, en pas na goedkeuren verzenden (B3, B5). */
function Beslissing({ quote, inquiry }: { quote: Quote; inquiry: Inquiry }) {
  const approveQuote = useStudioStore((s) => s.approveQuote)
  const holdQuote = useStudioStore((s) => s.holdQuote)
  const sendQuote = useStudioStore((s) => s.sendQuote)
  const [reden, setReden] = useState('')
  const [fout, setFout] = useState('')
  const blokkade = inquiry.validation.blocking > 0

  const doe = (result: ActionResult) => setFout(result.ok ? '' : result.error)

  return (
    <section aria-labelledby="beslissing-titel" className="card space-y-4">
      <h2 id="beslissing-titel" className="eyebrow">
        Offerte {quote.ref}
      </h2>

      {quote.status === 'concept' ? (
        <>
          <PrijsAanpassen quote={quote} />
          <div className="space-y-1">
            <label htmlFor="beslissing-reden" className="block font-semibold">
              {blokkade ? 'Reden (nodig, want er is een blokkade)' : 'Reden (nodig bij tegenhouden)'}
            </label>
            <textarea
              id="beslissing-reden"
              rows={3}
              value={reden}
              onChange={(e) => setReden(e.target.value)}
              aria-invalid={fout ? true : undefined}
              aria-describedby={fout ? 'beslissing-fout' : undefined}
              className="w-full rounded-control border border-line bg-surface px-3 py-2"
            />
            <Fout id="beslissing-fout" tekst={fout} />
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" onClick={() => doe(approveQuote(quote.ref, reden))}>
              Goedkeuren
            </button>
            <button type="button" className="btn" onClick={() => doe(holdQuote(quote.ref, reden))}>
              Tegenhouden
            </button>
          </div>
        </>
      ) : null}

      {quote.status === 'goedgekeurd' ? (
        <>
          <p className="text-sm">
            Goedgekeurd door {quote.approved_by} op {quote.approved_at ? formatDateTime(quote.approved_at) : ''}.
          </p>
          {quote.exception_reason ? <p className="text-sm">Uitzondering: {quote.exception_reason}</p> : null}
          <Fout id="beslissing-fout" tekst={fout} />
          <button type="button" className="btn btn-primary" onClick={() => doe(sendQuote(quote.ref))}>
            Verzenden (demo)
          </button>
        </>
      ) : null}

      {quote.status === 'tegengehouden' ? <p className="text-sm">Tegengehouden. Reden: {quote.hold_reason}</p> : null}

      {quote.status === 'verzonden' ? (
        <>
          <p className="text-sm">
            Verzonden op {quote.sent_at ? formatDateTime(quote.sent_at) : ''}. Geldig tot{' '}
            {quote.valid_until ? formatDate(quote.valid_until) : ''}. Er is geen e-mail verstuurd.
          </p>
          {quote.exception_reason ? <p className="text-sm">Uitzondering: {quote.exception_reason}</p> : null}
          <Link to={`/offerte/${inquiry.ref}`} className="text-sm">
            Bekijk wat de klant ziet
          </Link>
        </>
      ) : null}
    </section>
  )
}

/**
 * Controleweergave (leerdoel 2): klantvraag, gekozen onderdelen, prijsopbouw en meldingen bij elkaar.
 * Opent een medewerker de aanvraag, dan komt er een concept-offerte en ziet de klant "In behandeling".
 */
export function ControlePage() {
  const { ref = '' } = useParams()
  const inquiry = useStudioStore((s) => s.inquiries.find((i) => i.ref === ref))
  const quote = useStudioStore((s) => s.quotes.find((q) => q.inquiry_ref === ref))
  const audit = useStudioStore((s) => s.audit)
  const startReview = useStudioStore((s) => s.startReview)
  usePageTitle(`Aanvraag ${ref}`)

  useEffect(() => {
    if (inquiry && !quote) startReview(inquiry.ref)
  }, [inquiry, quote, startReview])

  if (!inquiry) {
    return (
      <div className="max-w-2xl space-y-4">
        <h1 className="text-3xl font-bold">Aanvraag niet gevonden</h1>
        <p>Er is in deze browser geen aanvraag met nummer {ref}.</p>
        <Link to="/medewerker" className="btn btn-primary">
          Naar de aanvragen
        </Link>
      </div>
    )
  }

  const price = quote?.price ?? inquiry.price
  const { contact } = inquiry

  return (
    <article className="space-y-6">
      <p className="no-print text-sm">
        <Link to="/medewerker">Terug naar de aanvragen</Link>
      </p>
      <header className="space-y-2">
        <p className="eyebrow">Aanvraag</p>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-bold">{inquiry.ref}</h1>
          <StatusLabel quote={quote} />
        </div>
        <p className="text-muted">
          {formatDateTime(inquiry.created_at)}, {HERKOMST[inquiry.source]}
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_24rem]">
        <div className="min-w-0 space-y-6">
          <section aria-labelledby="klantvraag-titel" className="card space-y-3">
            <h2 id="klantvraag-titel" className="eyebrow">
              Klantvraag
            </h2>
            {contact.note ? (
              <blockquote className="border-l-4 border-accent pl-3">{contact.note}</blockquote>
            ) : (
              <p className="text-muted">Geen opmerking.</p>
            )}
            <p className="text-sm">
              {contact.name}, {contact.email}
              {contact.phone ? `, ${contact.phone}` : ''}, postcode {contact.postcode} (verzonnen)
            </p>
            {inquiry.chat ? (
              <details className="text-sm">
                <summary className="cursor-pointer font-semibold">Gesprek met de assistent</summary>
                <ol className="mt-2 space-y-2">
                  {inquiry.chat.map((m, i) => (
                    <li key={i}>
                      <span className="font-semibold">{m.role === 'user' ? 'Klant' : 'AI'}:</span> {m.text}
                    </li>
                  ))}
                </ol>
              </details>
            ) : null}
          </section>

          <section aria-labelledby="onderdelen-titel" className="card space-y-4">
            <h2 id="onderdelen-titel" className="eyebrow">
              Gekozen onderdelen
            </h2>
            <OntwerpSamenvatting config={inquiry.config} />
            <Schets2D config={inquiry.config} />
          </section>
        </div>

        <div className="space-y-6">
          <Meldingen validation={inquiry.validation} hint={false} />

          <section aria-labelledby="prijsopbouw-titel" className="card space-y-3">
            <h2 id="prijsopbouw-titel" className="eyebrow">
              Prijsopbouw
            </h2>
            {price.ok ? (
              <PrijsOpbouw breakdown={price.breakdown} redenen />
            ) : (
              <>
                <p className="font-bold">Geen totaal</p>
                <ul className="list-disc space-y-1 pl-5 text-sm">
                  {price.problems.map((p, i) => (
                    <li key={i}>{p.message}</li>
                  ))}
                </ul>
              </>
            )}
            <PrijslijstRegel />
          </section>

          {quote ? <Beslissing quote={quote} inquiry={inquiry} /> : null}

          <section aria-labelledby="logboek-titel" className="card space-y-3">
            <h2 id="logboek-titel" className="eyebrow">
              Logboek
            </h2>
            <AuditList entries={audit.filter((e) => e.ref === inquiry.ref)} />
          </section>
        </div>
      </div>
    </article>
  )
}
