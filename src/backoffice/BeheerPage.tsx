import { useStudioStore } from '../app/studioStore'
import { usePageTitle } from '../app/usePageTitle'
import { catalog, formatDate, formatEuro, formatMeters, formatNumber, priceList, priceListLabel, ruleSets, type RuleSet } from '../core'
import { sizeText } from '../ui/labels'

const EENHEID: Record<string, string> = { stuk: 'per stuk', m: 'per meter', m2: 'per m²' }

/** "Ren minimaal 3 m² per kip, nachthok minimaal 1 m² per 3 kippen". Uit de regels zelf, niet overgetypt. */
function regelsKort(set: RuleSet): string {
  const delen = set.rules.flatMap((r) => {
    if (r.check.op !== 'min_per_hens' || r.severity === 'tip') return []
    const wat = r.check.metric === 'run_area_m2' ? 'ren' : r.check.metric === 'coop_area_m2' ? 'nachthok' : null
    if (!wat) return []
    const per = r.check.per_hens === 1 ? 'kip' : `${r.check.per_hens} kippen`
    return [`${wat} minimaal ${formatNumber(r.check.amount)} m² per ${per}`]
  })
  const tekst = delen.join(', ')
  return tekst.charAt(0).toUpperCase() + tekst.slice(1)
}

function Cijfers() {
  const inquiries = useStudioStore((s) => s.inquiries)
  const quotes = useStudioStore((s) => s.quotes)
  const audit = useStudioStore((s) => s.audit)
  const tel = (action: string | string[]) => audit.filter((e) => ([] as string[]).concat(action).includes(e.action)).length
  const rijen: [string, number][] = [
    ['Aanvragen', inquiries.length],
    ['Offertes verzonden', quotes.filter((q) => q.status === 'verzonden').length],
    ['Offertes tegengehouden', quotes.filter((q) => q.status === 'tegengehouden').length],
    ['Prijs aangepast door een medewerker', tel(['prijs aangepast', 'handmatige prijs'])],
    ['AI-antwoorden tegengehouden', tel('AI-antwoord tegengehouden')],
    ['Doorverwezen naar een medewerker', tel('doorverwezen naar een medewerker')],
  ]

  return (
    <section aria-labelledby="cijfers-titel" className="space-y-3">
      <h2 id="cijfers-titel" className="text-xl font-bold">
        Cijfers
      </h2>
      <p className="max-w-2xl">
        Er is nog geen nulmeting. Reactietijd en tijd per aanvraag zijn dus niet te vergelijken met hoe het nu gaat. Hieronder
        staat alleen wat er in deze browser is gebeurd.
      </p>
      <table className="w-full max-w-md text-sm">
        <caption className="sr-only">Tellingen in deze browser</caption>
        <tbody className="divide-y divide-line">
          {rijen.map(([label, aantal]) => (
            <tr key={label}>
              <th scope="row" className="py-1.5 pr-4 text-left font-normal">
                {label}
              </th>
              <td className="py-1.5 text-right font-semibold tabular-nums">{aantal}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

/** Beheer (FR-1201, FR-1204, FR-1207 en FR-1601), in een kleine versie: kijken, en de welzijnsregels kiezen. */
export function BeheerPage() {
  usePageTitle('Catalogus en prijzen')
  const welfareSet = useStudioStore((s) => s.welfareSet)
  const setWelfareSet = useStudioStore((s) => s.setWelfareSet)
  const welzijn = ruleSets.filter((s) => s.kind === 'welzijn')

  return (
    <div className="space-y-10">
      <header className="space-y-2">
        <p className="eyebrow">Beheerder</p>
        <h1 className="text-3xl font-bold">Catalogus en prijzen</h1>
      </header>

      <section aria-labelledby="prijslijst-titel" className="space-y-3">
        <h2 id="prijslijst-titel" className="text-xl font-bold">
          Prijslijst
        </h2>
        <dl className="grid max-w-md grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-muted">Naam</dt>
          <dd>{priceList.name} (testprijzen)</dd>
          <dt className="text-muted">Versie</dt>
          <dd className="break-all">{priceListLabel(priceList)}</dd>
          <dt className="text-muted">Geldig vanaf</dt>
          <dd>{formatDate(priceList.valid_from)}</dd>
          <dt className="text-muted">Bijgewerkt op</dt>
          <dd>{formatDate(priceList.updated_at)}</dd>
        </dl>
        <div className="overflow-x-auto">
          <table className="w-full max-w-2xl text-sm">
            <caption className="sr-only">Onderdelen en prijzen exclusief btw</caption>
            <thead>
              <tr className="border-b-2 border-line text-left">
                <th scope="col" className="py-1.5 pr-4">
                  Onderdeel
                </th>
                <th scope="col" className="hidden py-1.5 pr-4 sm:table-cell">
                  Code
                </th>
                <th scope="col" className="py-1.5 text-right">
                  Prijs excl. btw
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {catalog.components.map((c) => {
                const cents = priceList.prices[c.sku]
                return (
                  <tr key={c.sku}>
                    <th scope="row" className="py-1.5 pr-4 text-left font-normal">
                      {c.name}
                    </th>
                    <td className="hidden py-1.5 pr-4 font-mono text-xs text-muted sm:table-cell">{c.sku}</td>
                    <td className="py-1.5 text-right whitespace-nowrap tabular-nums">
                      {cents === undefined ? (
                        <span className="font-semibold text-block">geen prijs</span>
                      ) : (
                        `${formatEuro(cents)} ${EENHEID[c.unit]}`
                      )}
                    </td>
                  </tr>
                )
              })}
              <tr>
                <th scope="row" className="py-1.5 pr-4 text-left font-normal">
                  Maatwerktoeslag nachthok
                </th>
                <td className="hidden sm:table-cell" />
                <td className="py-1.5 text-right tabular-nums">{formatEuro(priceList.surcharges.custom_size)}</td>
              </tr>
              <tr>
                <th scope="row" className="py-1.5 pr-4 text-left font-normal">
                  Bezorgen regio A, regio B, ophalen
                </th>
                <td className="hidden sm:table-cell" />
                <td className="py-1.5 text-right tabular-nums">
                  {formatEuro(priceList.delivery.AREA_A)}, {formatEuro(priceList.delivery.AREA_B)}, {formatEuro(priceList.delivery.pickup)}
                </td>
              </tr>
              <tr>
                <th scope="row" className="py-1.5 pr-4 text-left font-normal">
                  Btw
                </th>
                <td className="hidden sm:table-cell" />
                <td className="py-1.5 text-right tabular-nums">{priceList.tax.rate_pct}%</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="modellen-titel" className="space-y-3">
        <h2 id="modellen-titel" className="text-xl font-bold">
          Modellen
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full max-w-2xl text-sm">
            <thead>
              <tr className="border-b-2 border-line text-left">
                <th scope="col" className="py-1.5 pr-4">
                  Model
                </th>
                <th scope="col" className="py-1.5 pr-4">
                  Kippen
                </th>
                <th scope="col" className="py-1.5 pr-4">
                  Nachthok standaard
                </th>
                <th scope="col" className="py-1.5">
                  Ren standaard
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {catalog.models.map((m) => (
                <tr key={m.id}>
                  <th scope="row" className="py-1.5 pr-4 text-left font-normal">
                    {m.name}
                  </th>
                  <td className="py-1.5 pr-4 whitespace-nowrap">
                    {m.capacity.min} tot {m.capacity.max}
                  </td>
                  <td className="py-1.5 pr-4">
                    {sizeText(m.coop.w.standard, m.coop.d.standard)}, hoogte {formatMeters(m.coop.h.standard)}
                  </td>
                  <td className="py-1.5">{sizeText(m.run.w.standard, m.run.d.standard)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="welzijn-titel" className="space-y-3">
        <h2 id="welzijn-titel" className="text-xl font-bold">
          Welzijnsregels
        </h2>
        <fieldset className="max-w-2xl space-y-3">
          <legend className="sr-only">Actieve regelset voor dierenwelzijn</legend>
          {welzijn.map((set) => (
            <label
              key={set.id}
              className={`flex cursor-pointer items-start gap-3 rounded-card border p-4 ${
                welfareSet === set.id ? 'border-accent bg-accent-soft' : 'border-line bg-surface'
              }`}
            >
              <input
                type="radio"
                name="welzijn"
                value={set.id}
                checked={welfareSet === set.id}
                onChange={() => setWelfareSet(set.id)}
                className="mt-1 h-5 w-5 shrink-0 accent-[var(--color-accent)]"
              />
              <span className="space-y-1">
                <span className="block font-semibold">
                  {set.name}
                  {welfareSet === set.id ? ' (actief)' : ''}
                </span>
                <span className="block text-sm">{regelsKort(set)}.</span>
                <span className="block text-xs text-muted">Bron: {set.source}</span>
              </span>
            </label>
          ))}
        </fieldset>
      </section>

      <Cijfers />
    </div>
  )
}
