import { formatDate, formatEuro, formatQty, priceList, type PriceBreakdown, type PriceResult } from '../core'

export type PriceKind = 'indicatieprijs' | 'offerteprijs'

const KIND_LABEL: Record<PriceKind, string> = { indicatieprijs: 'Indicatieprijs', offerteprijs: 'Offerteprijs' }

/**
 * De prijsopbouw als tabel. Alle bedragen komen letterlijk uit de prijsmotor.
 * De reden van een aanpassing is intern: die ziet alleen de medewerker.
 */
export function PrijsOpbouw({ breakdown, redenen = false }: { breakdown: PriceBreakdown; redenen?: boolean }) {
  return (
    <table className="w-full text-sm">
      <caption className="pb-2 text-left text-muted">Bedragen exclusief btw, behalve het totaal.</caption>
      <thead className="sr-only">
        <tr>
          <th scope="col">Onderdeel</th>
          <th scope="col">Aantal</th>
          <th scope="col">Bedrag</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {breakdown.lines.map((line) => (
          <tr key={line.sku} className="align-top">
            <th scope="row" className="py-1.5 pr-2 text-left font-normal">
              {line.name}
              {line.manual && redenen ? <span className="block text-xs text-muted">Handmatige prijs: {line.manual.reason}</span> : null}
            </th>
            <td className="py-1.5 pr-2 whitespace-nowrap text-muted">{formatQty(line.qty_milli, line.unit)}</td>
            <td className="py-1.5 text-right whitespace-nowrap tabular-nums">{formatEuro(line.line_cents)}</td>
          </tr>
        ))}
        {breakdown.surcharges.map((s) => (
          <tr key={s.type} className="align-top">
            <th scope="row" className="py-1.5 pr-2 text-left font-normal">
              {s.label}
              <span className="block text-xs text-muted">{s.explain}</span>
            </th>
            <td />
            <td className="py-1.5 text-right whitespace-nowrap tabular-nums">{formatEuro(s.cents)}</td>
          </tr>
        ))}
        <tr>
          <th scope="row" className="py-1.5 pr-2 text-left font-normal">
            {breakdown.delivery.label}
          </th>
          <td />
          <td className="py-1.5 text-right whitespace-nowrap tabular-nums">{formatEuro(breakdown.delivery.cents)}</td>
        </tr>
        {breakdown.adjustments.map((a, i) => (
          <tr key={`aanpassing-${i}`} className="align-top">
            <th scope="row" className="py-1.5 pr-2 text-left font-normal">
              {a.label}
              {redenen ? <span className="block text-xs text-muted">Reden: {a.reason}</span> : null}
            </th>
            <td />
            <td className="py-1.5 text-right whitespace-nowrap tabular-nums">{formatEuro(a.cents)}</td>
          </tr>
        ))}
      </tbody>
      <tfoot className="border-t-2 border-line">
        <tr>
          <th scope="row" colSpan={2} className="pt-2 text-left font-normal">
            Subtotaal exclusief btw
          </th>
          <td className="pt-2 text-right tabular-nums">{formatEuro(breakdown.subtotal_excl_cents)}</td>
        </tr>
        <tr>
          <th scope="row" colSpan={2} className="text-left font-normal">
            Btw {breakdown.tax.rate_pct}%
          </th>
          <td className="text-right tabular-nums">{formatEuro(breakdown.tax.cents)}</td>
        </tr>
        <tr>
          <th scope="row" colSpan={2} className="pt-1 text-left font-bold">
            Totaal inclusief btw
          </th>
          <td className="pt-1 text-right font-bold tabular-nums">{formatEuro(breakdown.total_incl_cents)}</td>
        </tr>
      </tfoot>
    </table>
  )
}

export function PrijslijstRegel() {
  return (
    <p className="text-xs text-muted">
      Testprijzen uit de prijslijst {priceList.id}@{priceList.version}, bijgewerkt op {formatDate(priceList.updated_at)}.
    </p>
  )
}

/**
 * Prijs met label en uitklapbare opbouw (FR-401 tot en met FR-404 en FR-408).
 * Geeft de prijsmotor geen totaal, dan staat er ook geen bedrag. Wel wat er ontbreekt.
 */
export function PrijsPaneel({
  price,
  kind,
  breakdownOpen = false,
}: {
  price: PriceResult
  kind: PriceKind
  /** Op de offertepagina staat de opbouw altijd open, ook bij afdrukken. */
  breakdownOpen?: boolean
}) {
  return (
    <section id="prijs" aria-labelledby="prijs-titel" tabIndex={-1} className="card space-y-3">
      <h2 id="prijs-titel" className="eyebrow">
        {KIND_LABEL[kind]}
      </h2>
      {price.ok ? (
        <>
          <p>
            <span className="block text-3xl font-bold tabular-nums" data-testid="prijs-totaal">
              {formatEuro(price.breakdown.total_incl_cents)}
            </span>
            <span className="text-sm text-muted">inclusief {price.breakdown.tax.rate_pct}% btw</span>
          </p>
          {kind === 'indicatieprijs' ? (
            <p className="text-sm">Een medewerker controleert de prijs voordat je een offerte krijgt.</p>
          ) : null}
          {breakdownOpen ? (
            <PrijsOpbouw breakdown={price.breakdown} />
          ) : (
            <details className="group">
              <summary className="cursor-pointer text-sm font-semibold text-accent">Prijsopbouw bekijken</summary>
              <div className="mt-2">
                <PrijsOpbouw breakdown={price.breakdown} />
              </div>
            </details>
          )}
        </>
      ) : (
        <div className="space-y-2">
          <p className="text-xl font-bold">Nog geen prijs</p>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {price.problems.map((p, i) => (
              <li key={i}>{p.message}</li>
            ))}
          </ul>
          <p className="text-sm">
            De prijsmotor verzint geen bedrag. Je kunt wel een offerte aanvragen. Een medewerker bepaalt dan de prijs.
          </p>
        </div>
      )}
      <PrijslijstRegel />
    </section>
  )
}
