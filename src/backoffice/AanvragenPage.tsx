import { Link } from 'react-router-dom'
import { quoteFor, useStudioStore } from '../app/studioStore'
import { usePageTitle } from '../app/usePageTitle'
import { findModel, formatEuro, type PriceResult } from '../core'
import { countLabel, countText, formatDateTime } from '../ui/labels'
import { StatusLabel } from './Status'

const prijsTekst = (price: PriceResult) => (price.ok ? formatEuro(price.breakdown.total_incl_cents) : 'geen prijs')

/** Inbox van de medewerker (FR-1001): alle aanvragen met status, nieuwste bovenaan. */
export function AanvragenPage() {
  usePageTitle('Aanvragen')
  const inquiries = useStudioStore((s) => s.inquiries)
  const quotes = useStudioStore((s) => s.quotes)
  const lijst = [...inquiries].sort((a, b) => b.created_at.localeCompare(a.created_at))

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <p className="eyebrow">Medewerker</p>
        <h1 className="text-3xl font-bold">Aanvragen</h1>
      </header>

      {lijst.length === 0 ? (
        <p>Er zijn geen aanvragen.</p>
      ) : (
        <ul className="space-y-3" aria-label="Aanvragen">
          {lijst.map((inquiry) => {
            const quote = quoteFor(quotes, inquiry.ref)
            const { blocking } = inquiry.validation
            return (
              <li key={inquiry.ref}>
                <Link
                  to={`/medewerker/aanvraag/${inquiry.ref}`}
                  className="card flex flex-col gap-3 text-ink no-underline hover:border-accent sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-bold text-accent underline underline-offset-2">{inquiry.ref}</p>
                    <p>
                      {findModel(inquiry.config.model_id)?.name ?? inquiry.config.model_id},{' '}
                      {countText(inquiry.config.animal_profile.count)}
                    </p>
                    <p className="text-sm text-muted">
                      {formatDateTime(inquiry.created_at)} · {prijsTekst(quote?.price ?? inquiry.price)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                    {blocking > 0 ? (
                      <span className="text-sm font-semibold text-block">
                        <span aria-hidden="true">✕ </span>
                        {countLabel(blocking, 'blokkade', 'blokkades')}
                      </span>
                    ) : null}
                    <StatusLabel quote={quote} />
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
