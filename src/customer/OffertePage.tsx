import { Link, useLocation, useParams } from 'react-router-dom'
import { sentQuoteFor, useStudioStore, type InquiryStatus } from '../app/studioStore'
import { usePageTitle } from '../app/usePageTitle'
import { formatDate, type PriceResult } from '../core'
import { Meldingen } from '../ui/Meldingen'
import { OntwerpSamenvatting } from '../ui/OntwerpSamenvatting'
import { PrijsPaneel } from '../ui/Prijs'
import { Schets2D } from '../ui/Schets2D'

const STATUS_STAPPEN: { id: InquiryStatus; label: string }[] = [
  { id: 'ontvangen', label: 'Ontvangen' },
  { id: 'in_behandeling', label: 'In behandeling' },
  { id: 'offerte_klaar', label: 'Offerte klaar' },
  { id: 'geaccepteerd', label: 'Geaccepteerd' },
]

/**
 * Pagina met de aanvraag en, na goedkeuring door een medewerker, de offerte (FR-502 tot en met FR-504).
 * Zolang er geen verzonden offerte is, staat er "indicatieprijs" en is er geen offerte.
 */
export function OffertePage() {
  const { ref = '' } = useParams()
  const location = useLocation()
  const nieuw = (location.state as { nieuw?: boolean } | null)?.nieuw === true
  const inquiry = useStudioStore((s) => s.inquiries.find((i) => i.ref === ref))
  const quotes = useStudioStore((s) => s.quotes)
  const quote = inquiry ? sentQuoteFor(quotes, inquiry.ref) : undefined
  usePageTitle(quote ? `Offerte ${quote.ref}` : `Aanvraag ${ref}`)

  if (!inquiry) {
    return (
      <div className="max-w-2xl space-y-4">
        <h1 className="text-3xl font-bold">Aanvraag niet gevonden</h1>
        <p>
          Er is in deze browser geen aanvraag met nummer {ref}. Aanvragen staan alleen in de browser waarin je ze hebt
          gemaakt. Na "Demo resetten" zijn ze weg.
        </p>
        <Link to="/" className="btn btn-primary">
          Naar de startpagina
        </Link>
      </div>
    )
  }

  const price: PriceResult = quote ? { ok: true, breakdown: quote.price } : inquiry.price
  const statusIndex = STATUS_STAPPEN.findIndex((s) => s.id === inquiry.status)

  return (
    <article className="space-y-6">
      {nieuw ? (
        <div role="status" className="no-print rounded-card border border-ok bg-ok-soft p-4">
          <p className="font-bold text-ok">Je aanvraag is ontvangen. Je referentienummer is {inquiry.ref}.</p>
          <p className="mt-1 text-sm">
            In deze demo reageert niemand echt. In een echte situatie staat hier hoe snel je een reactie krijgt. Dat
            weten we nog niet, want er is nog geen nulmeting gedaan.
          </p>
        </div>
      ) : null}

      <header className="space-y-2">
        <p className="eyebrow">{quote ? 'Offerte' : 'Aanvraag'}</p>
        <h1 className="text-3xl font-bold">{quote ? `Offerte ${quote.ref}` : `Aanvraag ${inquiry.ref}`}</h1>
        <p className="text-muted">
          Aangevraagd op {formatDate(inquiry.created_at)}
          {quote?.approved_at ? `. Goedgekeurd op ${formatDate(quote.approved_at)}` : ''}
          {quote?.valid_until ? `. Geldig tot ${formatDate(quote.valid_until)}` : ''}.
        </p>
      </header>

      <section aria-labelledby="status-titel" className="card space-y-3">
        <h2 id="status-titel" className="eyebrow">
          Status
        </h2>
        {inquiry.status === 'verlopen' ? (
          <p className="font-semibold">Deze offerte is verlopen.</p>
        ) : (
          <ol className="grid gap-2 sm:grid-cols-4">
            {STATUS_STAPPEN.map((s, i) => {
              const klaar = i < statusIndex
              const nu = i === statusIndex
              return (
                <li
                  key={s.id}
                  aria-current={nu ? 'step' : undefined}
                  className={`rounded-control border p-3 text-sm ${
                    nu ? 'border-accent bg-accent-soft font-bold' : klaar ? 'border-line bg-surface' : 'border-dashed border-line text-muted'
                  }`}
                >
                  <span aria-hidden="true">{klaar ? '✓ ' : nu ? '● ' : ''}</span>
                  {s.label}
                  <span className="sr-only">{klaar ? ' (gedaan)' : nu ? ' (nu)' : ' (nog niet)'}</span>
                </li>
              )
            })}
          </ol>
        )}
        {!quote ? (
          <p className="text-sm">
            Er is nog geen offerte. Een medewerker controleert eerst je ontwerp en de prijs. Tot die tijd is het bedrag
            hieronder een indicatieprijs.
          </p>
        ) : null}
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_24rem]">
        <section aria-labelledby="ontwerp-titel" className="min-w-0 space-y-4">
          <h2 id="ontwerp-titel" className="text-xl font-bold">
            Je ontwerp
          </h2>
          <Schets2D config={inquiry.config} />
          <div className="card">
            <OntwerpSamenvatting config={inquiry.config} />
          </div>
        </section>
        <div className="space-y-4">
          <PrijsPaneel price={price} kind={quote ? 'offerteprijs' : 'indicatieprijs'} breakdownOpen />
          {inquiry.validation.results.length > 0 || inquiry.validation.unchecked.length > 0 ? (
            <Meldingen validation={inquiry.validation} />
          ) : null}
        </div>
      </div>

      <section aria-labelledby="gegevens-titel" className="card space-y-2 text-sm">
        <h2 id="gegevens-titel" className="eyebrow">
          Je gegevens (verzonnen)
        </h2>
        <p>
          {inquiry.contact.name}, {inquiry.contact.email}
          {inquiry.contact.phone ? `, ${inquiry.contact.phone}` : ''}, postcode {inquiry.contact.postcode}
        </p>
        {inquiry.contact.note ? <p>Opmerking: {inquiry.contact.note}</p> : null}
      </section>

      <section aria-labelledby="voorwaarden-titel" className="space-y-1 text-sm text-muted">
        <h2 id="voorwaarden-titel" className="font-semibold text-ink">
          Voorwaarden
        </h2>
        <p>
          Dit is een schoolproject met testprijzen. Je kunt niets bestellen en er is geen echte offerte. De prijs is
          berekend met dezelfde prijsmotor als in de configurator en de chat.
        </p>
      </section>

      <div className="no-print flex flex-wrap gap-3">
        <button type="button" className="btn" onClick={() => window.print()}>
          Afdrukken
        </button>
        <Link to="/" className="btn">
          Naar de startpagina
        </Link>
      </div>
    </article>
  )
}
