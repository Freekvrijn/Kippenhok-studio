import { Link } from 'react-router-dom'
import { usePageTitle } from '../app/usePageTitle'
import { formatEuro, priceBom, priceConfiguration, type PriceResult } from '../core'
import { GOLDEN_CASES, type GoldenCase } from '../core/golden/prijs.golden'

const REPO_URL = 'https://github.com/Freekvrijn/Kippenhok-studio'

/** Stand van de geautomatiseerde toetsen. Bijwerken als er toetsen bijkomen. */
export const TOETSEN = { aantal: 235, datum: '13 december 2026' }

/** De prijsmotor rekent hier echt, in jouw browser. De verwachte uitkomst is met de hand uitgerekend. */
function uitkomst(g: GoldenCase): PriceResult {
  return 'bom' in g.invoer ? priceBom(g.invoer.bom) : priceConfiguration(g.invoer.config, g.invoer.options)
}

function verwachtTekst(g: GoldenCase): string {
  return g.verwacht.ok ? formatEuro(g.verwacht.totaal_incl) : 'geen prijs'
}

function motorTekst(r: PriceResult): string {
  return r.ok ? formatEuro(r.breakdown.total_incl_cents) : 'geen prijs'
}

function klopt(g: GoldenCase, r: PriceResult): boolean {
  if (!g.verwacht.ok) {
    const { probleem, veld } = g.verwacht
    return !r.ok && r.problems.some((p) => p.kind === probleem && ('sku' in p ? p.sku : 'field' in p ? p.field : '') === veld)
  }
  return r.ok && r.breakdown.total_incl_cents === g.verwacht.totaal_incl && r.breakdown.tax.cents === g.verwacht.btw
}

function Klopt({ ja }: { ja: boolean }) {
  return ja ? (
    <span className="font-semibold text-ok">
      <span aria-hidden="true">✓ </span>klopt
    </span>
  ) : (
    <span className="font-semibold text-block">
      <span aria-hidden="true">✕ </span>klopt niet
    </span>
  )
}

const LEERDOEL_1 = ['G01', 'G02', 'G03']

type Stand = 'Getoetst' | 'Deels' | 'Niet gebouwd'

const CRITERIA: { id: string; wat: string; stand: Stand; hoe: string }[] = [
  { id: 'B1', wat: 'Prijs is overal gelijk', stand: 'Getoetst', hoe: 'Chat, configurator en offerte geven op de cent hetzelfde totaal.' },
  { id: 'B2', wat: 'De AI verzint geen getallen', stand: 'Getoetst', hoe: 'Een bedrag dat niet uit get_price komt wordt tegengehouden, ook als de klant het zelf noemt.' },
  { id: 'B3', wat: 'Geen offerte zonder goedkeuring', stand: 'Getoetst', hoe: 'Verzenden van een concept of tegengehouden offerte wordt geweigerd en gelogd. Alleen in de app, er is geen server.' },
  { id: 'B4', wat: 'Prijswijziging met reden', stand: 'Getoetst', hoe: 'Zonder reden geweigerd. Met reden staat het totaal oud en nieuw in het logboek.' },
  { id: 'B5', wat: 'Welzijn-blokkade', stand: 'Getoetst', hoe: 'Aanvragen mag, goedkeuren alleen met een schriftelijke uitzondering.' },
  { id: 'B6', wat: 'Prijslijst met versies', stand: 'Deels', hoe: 'Aanvraag en offerte bewaren de prijs van dat moment. Er is maar één prijslijst, dus wisselen is niet getest.' },
  { id: 'B7', wat: 'Importvoorbeeld', stand: 'Niet gebouwd', hoe: 'Er is geen import van een prijslijst.' },
  { id: 'B8', wat: 'Doorverwijzen bij gezondheidsvraag', stand: 'Getoetst', hoe: 'De demo-AI verwijst naar een dierenarts, zonder diagnose en zonder tools.' },
  { id: 'B9', wat: 'Terugval zonder 3D', stand: 'Getoetst', hoe: 'Zonder WebGL werken de plattegrond, de prijs en de meldingen.' },
  { id: 'B10', wat: 'Storing van AI', stand: 'Getoetst', hoe: 'De chat geeft een nette melding en biedt een medewerker aan.' },
  { id: 'B11', wat: 'Privacy', stand: 'Deels', hoe: 'E-mail, telefoon en postcode worden afgeschermd voordat een bericht naar de AI gaat. Namen niet (A16).' },
  { id: 'B12', wat: 'Rechten', stand: 'Niet gebouwd', hoe: 'Er is geen inlog. Aanvragen staan alleen in je eigen browser.' },
  { id: 'B13', wat: 'Toegankelijkheid', stand: 'Deels', hoe: 'Zie hieronder. Het nachthok verplaatsen kan alleen door te slepen, niet met het toetsenbord.' },
  { id: 'B14', wat: 'Offerte accepteren', stand: 'Niet gebouwd', hoe: 'De klant kan een offerte bekijken, maar niet accepteren.' },
]

export function TestverslagPage() {
  usePageTitle('Testverslag')
  const leerdoel = GOLDEN_CASES.filter((g) => LEERDOEL_1.includes(g.id))
  const alles = GOLDEN_CASES.map((g) => ({ g, r: uitkomst(g) }))
  const allesKlopt = alles.every(({ g, r }) => klopt(g, r))

  return (
    <article className="max-w-3xl space-y-10">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold">Testverslag</h1>
        <p className="text-muted">Stand {TOETSEN.datum}. Alleen wat echt gecontroleerd is.</p>
      </header>

      <section aria-labelledby="prijs-titel" className="space-y-4">
        <h2 id="prijs-titel" className="text-xl font-bold">
          Prijs: met de hand naast de prijsmotor
        </h2>
        <p>
          Leerdoel 1. Drie keer hetzelfde Starterhok: de basis, met één extra optie, en met een optie zonder prijs. De
          prijsmotor rekent hieronder in je browser, de verwachting is met de hand uitgerekend.
        </p>
        {leerdoel.map((g) => {
          const r = uitkomst(g)
          return (
            <section key={g.id} aria-labelledby={`case-${g.id}`} className="card space-y-3">
              <h3 id={`case-${g.id}`} className="font-bold">
                {g.id}. {g.titel}
              </h3>
              <ol className="list-decimal space-y-1 pl-5 text-sm">
                {g.handberekening.map((regel) => (
                  <li key={regel}>{regel}</li>
                ))}
              </ol>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                <dt className="text-muted">Met de hand</dt>
                <dd className="font-semibold tabular-nums">{verwachtTekst(g)}</dd>
                <dt className="text-muted">Prijsmotor</dt>
                <dd className="font-semibold tabular-nums">
                  {motorTekst(r)}
                  {!r.ok ? ` (${r.problems[0]?.message ?? ''})` : ''}
                </dd>
                <dt className="text-muted">Uitkomst</dt>
                <dd>
                  <Klopt ja={klopt(g, r)} />
                </dd>
              </dl>
            </section>
          )
        })}

        <details className="card">
          <summary className="cursor-pointer font-semibold">
            Alle {alles.length} golden cases: {allesKlopt ? 'allemaal gelijk' : 'niet allemaal gelijk'}
          </summary>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b-2 border-line text-left">
                  <th scope="col" className="py-1.5 pr-3">
                    Geval
                  </th>
                  <th scope="col" className="py-1.5 pr-3 text-right">
                    Met de hand
                  </th>
                  <th scope="col" className="py-1.5 pr-3 text-right">
                    Prijsmotor
                  </th>
                  <th scope="col" className="py-1.5">
                    <span className="sr-only">Uitkomst</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {alles.map(({ g, r }) => (
                  <tr key={g.id} className="align-top">
                    <th scope="row" className="py-1.5 pr-3 text-left font-normal">
                      {g.id}. {g.titel}
                    </th>
                    <td className="py-1.5 pr-3 text-right whitespace-nowrap tabular-nums">{verwachtTekst(g)}</td>
                    <td className="py-1.5 pr-3 text-right whitespace-nowrap tabular-nums">{motorTekst(r)}</td>
                    <td className="py-1.5 whitespace-nowrap">
                      <Klopt ja={klopt(g, r)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>

      <section aria-labelledby="medewerker-titel" className="space-y-3">
        <h2 id="medewerker-titel" className="text-xl font-bold">
          Controleweergave voor de medewerker
        </h2>
        <p>
          Leerdoel 2. Bij <Link to="/medewerker">Aanvragen</Link> staan twee verzonnen aanvragen klaar. Bij HS-2026-0002
          ontbreekt het aantal kippen. Daar staat een blokkade, de regels voor ruimte zijn niet gecontroleerd, en
          goedkeuren of tegenhouden kan alleen met een reden. Dat is getoetst, niet met een mens getest.
        </p>
      </section>

      <section aria-labelledby="gemini-titel" className="space-y-3">
        <h2 id="gemini-titel" className="text-xl font-bold">
          Gemini (live sinds 13 december)
        </h2>
        <p>
          De koppeling met Gemini via een eigen Worker is eerst getoetst met een nagemaakte Gemini, ook in headless
          Chrome. De tools draaien in de browser met de prijsmotor, een verzonnen bedrag wordt tegengehouden, e-mail en
          telefoon gaan niet mee, en zonder Worker antwoordt de AI-demo.
        </p>
        <p>
          Op 13 december staat de echte Gemini (gemini-3.5-flash-lite) live. Eerste test op de live site in headless
          Chrome, twee berichten: &quot;Ik heb 4 kippen en een kleine tuin&quot; en &quot;budget ongeveer 800 euro, ze
          moeten er ook bij regen goed uit kunnen&quot;. Gemini gebruikte de tools en stelde het Starterhok voor (nachthok
          1,5 × 0,9 m, ren 2 × 6 m). In de tekst en op de kaart stond hetzelfde bedrag, € 860,55, uit de prijsmotor. Alle
          antwoorden hadden het label &quot;AI (Gemini)&quot;.
        </p>
        <p>
          Daarna is de systeemprompt aangepast en kreeg get_price het budget erbij. Get_price zegt nu zelf of het totaal
          binnen het budget valt. Het budget komt niet in de uitvoer, zodat de controle op getallen het niet als prijs
          doorlaat. Dezelfde twee berichten gingen daarna nog drie keer naar de live site, met prompt versie 4.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <caption className="sr-only">Gemini voor en na de nieuwe systeemprompt</caption>
            <thead>
              <tr className="border-b-2 border-line text-left">
                <th scope="col" className="py-1.5 pr-3">
                  Punt
                </th>
                <th scope="col" className="py-1.5 pr-3">
                  Voor (versie 2, 1 test)
                </th>
                <th scope="col" className="py-1.5">
                  Na (versie 4, 3 tests)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line align-top">
              <tr>
                <th scope="row" className="py-1.5 pr-3 text-left">
                  Budget
                </th>
                <td className="py-1.5 pr-3">€&nbsp;860,55 bij een budget van 800 euro. Gemini zei er niets over.</td>
                <td className="py-1.5">
                  3 van 3 goed. Gemini gaf het budget elke keer aan get_price. Twee keer €&nbsp;781,90 &quot;binnen je budget&quot;, één
                  keer €&nbsp;877,49 &quot;boven je budget&quot;.
                </td>
              </tr>
              <tr>
                <th scope="row" className="py-1.5 pr-3 text-left">
                  Regen
                </th>
                <td className="py-1.5 pr-3">Niet op ingegaan.</td>
                <td className="py-1.5">
                  3 van 3 goed. De Hok-Studio heeft geen overdekte ren, en een medewerker kan meedenken.
                </td>
              </tr>
              <tr>
                <th scope="row" className="py-1.5 pr-3 text-left">
                  Voorstellen
                </th>
                <td className="py-1.5 pr-3">
                  &quot;Hallo! ... Ik ben een AI-assistent van de Hok-Studio&quot;, terwijl het welkomstbericht dat al zei.
                </td>
                <td className="py-1.5">3 van 3 goed. Gemini begint meteen met het antwoord.</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>Gezien in dezelfde tests, en wat ermee gebeurde:</p>
        <ul className="list-disc space-y-1 pl-6">
          <li>
            Gemini zette zelf zwaar gaas in het ontwerp, waardoor het boven het budget kwam. Het zei dat wel eerlijk. Met
            versie 3 en 4 elk een keer. Versie 4 zegt dat alleen de klant extra&apos;s kiest. In de 9 runs met versie 5
            niet meer gezien.
          </li>
          <li>
            Gemini verzon maten. Van &quot;een kleine tuin&quot; maakte het een tuin van 4 bij 3 meter en een ren van 12 m², en
            dan werd de prijs €&nbsp;764,96 in plaats van €&nbsp;781,90. Opgelost in de code: de browser neemt een maat of
            aantal alleen over als de klant dat getal zelf noemde.
          </li>
          <li>
            Gemini schreef getallen in woorden, een keer zelfs de prijs (&quot;zeven honderd eenentachtig euro&quot;). Die las
            de controle niet. Nu houdt de controle tientallen, honderd, duizend en &quot;komma&quot; in woorden tegen, en vraagt
            de prompt (versie 6) om cijfers. Twee tot en met twaalf in woorden wordt nog niet gecontroleerd.
          </li>
          <li>
            Met versie 5 hield de controle 2 van de 6 keer het tweede antwoord tegen. Welk getal het was, is niet gezien.
            Met versie 6 in 3 runs niet.
          </li>
          <li>
            Een keer deed Gemini 5 tool-rondes achter elkaar, de grens. Toen antwoordde de AI-demo, met dat label erbij.
            De grens is nu 8.
          </li>
        </ul>
        <p>
          Knop &quot;Vraag de AI&quot; in de configurator, live getest bij stap 3 (Familiehok, 6 kippen) en stap 4 (Starterhok, 3
          kippen). Gemini las het ontwerp met get_configuration, maakte geen nieuw voorstel, noemde de blokkades en gaf
          dezelfde prijs als de configurator (€&nbsp;794,49 en €&nbsp;608,29).
        </p>
      </section>

      <section aria-labelledby="toetsen-titel" className="space-y-3">
        <h2 id="toetsen-titel" className="text-xl font-bold">
          Geautomatiseerde toetsen
        </h2>
        <p>
          {TOETSEN.aantal} toetsen, allemaal groen. Ze draaien bij elke uitrol in{' '}
          <a href={`${REPO_URL}/actions`} rel="noreferrer">
            GitHub Actions
          </a>
          . Hieronder per acceptatiecriterium uit de PRD (bijlage B).
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b-2 border-line text-left">
                <th scope="col" className="py-1.5 pr-3">
                  Criterium
                </th>
                <th scope="col" className="py-1.5 pr-3">
                  Stand
                </th>
                <th scope="col" className="py-1.5">
                  Wat
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {CRITERIA.map((c) => (
                <tr key={c.id} className="align-top">
                  <th scope="row" className="py-1.5 pr-3 text-left font-normal">
                    {c.id}. {c.wat}
                  </th>
                  <td
                    className={`py-1.5 pr-3 font-semibold whitespace-nowrap ${
                      c.stand === 'Getoetst' ? 'text-ok' : c.stand === 'Deels' ? 'text-warn' : 'text-muted'
                    }`}
                  >
                    {c.stand}
                  </td>
                  <td className="py-1.5">{c.hoe}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="toegankelijk-titel" className="space-y-3">
        <h2 id="toegankelijk-titel" className="text-xl font-bold">
          Toegankelijkheid
        </h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Elke pagina gaat bij elke uitrol door axe-core (WCAG 2.1 A en AA): 0 fouten. Kleurcontrast kan die toets niet
            meten.
          </li>
          <li>
            Kleurcontrast en de andere regels zijn op 13 december met axe-core in headless Chrome nagekeken, op 390 en 1280
            px breed. Kleurcontrast gaf 0 fouten. Wel één fout op elke pagina: de naam van de link met het logo week af van
            de zichtbare tekst. Die is opgelost.
          </li>
          <li>
            Met Tab nagelopen in de controleweergave en in stap 1 van het samenstellen: je komt eerst bij "Ga naar de
            inhoud" en daarna bij alle knoppen en velden, ook Goedkeuren en Tegenhouden, steeds met een focusrand. Eén ding
            kan niet met het toetsenbord: het nachthok verplaatsen. Dat gaat alleen door te slepen.
          </li>
          <li>Niet getest: een echte schermlezer, een echte telefoon en een echte muis.</li>
        </ul>
      </section>

      <section aria-labelledby="mensen-titel" className="space-y-3">
        <h2 id="mensen-titel" className="text-xl font-bold">
          Test met mensen
        </h2>
        <p>
          Nog niet gedaan. Het plan: een groepsgenoot beoordeelt de twee klaargezette aanvragen en moet bij de onvolledige
          kunnen aanwijzen dat het aantal kippen ontbreekt en de offerte tegenhouden.
        </p>
        <div className="rounded-card border border-dashed border-line bg-surface p-4">
          <p className="font-semibold">Uitkomst</p>
          <p className="text-muted">Nog in te vullen.</p>
        </div>
        <p>Er is ook nog geen nulmeting. Daarom zeggen we niets over sneller of beter.</p>
      </section>
    </article>
  )
}
