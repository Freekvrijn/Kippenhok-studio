import { Link } from 'react-router-dom'
import { usePageTitle } from '../app/usePageTitle'

const REPO_URL = 'https://github.com/Freekvrijn/Kippenhok-studio'

const NOG_UITZOEKEN = [
  'Hoeveel aanvragen er per week binnenkomen en hoe lang een reactie nu duurt. Dat is de nulmeting.',
  'Welke gegevens we mogen gebruiken (AVG).',
  'Welke onderdelen en prijsregels er in het echt zijn voor maatwerk.',
  'Welke bron we volgen voor dierenwelzijn.',
  'Of de naam Kippenhuis.nl in het project gebruikt mag worden.',
]

export function OverPage() {
  usePageTitle('Over dit project')

  return (
    <article className="max-w-3xl space-y-10">
      <header className="space-y-3">
        <h1 className="text-3xl font-bold">Over dit project</h1>
        <p className="text-lg text-muted">
          Dit is een schoolproject voor de minor AI Marketing- en Salesadviseur van Avans Hogeschool. Het is geen site
          van Kippenhuis.nl en je kunt hier niets bestellen.
        </p>
      </header>

      <section aria-labelledby="vraag" className="space-y-3">
        <h2 id="vraag" className="text-xl font-bold">
          De vraag
        </h2>
        <p>
          Met onze projectgroep onderzoeken we een eigen case: de stap van klantvraag naar concept-offerte bij een
          webwinkel voor hobby-pluimvee. Op onze praatplaat staat de vraag zo:
        </p>
        <blockquote className="border-l-4 border-accent bg-surface py-3 pr-4 pl-4">
          Hoe kunnen we adviseren, samenstellen en offreren bij Kippenhuis.nl met AI ondersteunen, zodat klanten zelf
          een hok samenstellen, meteen de prijs zien en sneller een offerte krijgen?
        </blockquote>
      </section>

      <section aria-labelledby="wie-doet-wat" className="space-y-3">
        <h2 id="wie-doet-wat" className="text-xl font-bold">
          Wat doet AI en wat beslist de mens?
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="card">
            <h3 className="font-bold">AI helpt</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
              <li>Vragen stellen en een voorstel doen</li>
              <li>Een concepttekst schrijven</li>
            </ul>
          </div>
          <div className="card">
            <h3 className="font-bold">Vaste regels rekenen</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
              <li>De prijs komt uit prijsregels</li>
              <li>Regels controleren of het hok past bij het aantal kippen</li>
            </ul>
          </div>
          <div className="card">
            <h3 className="font-bold">De mens beslist</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
              <li>Elke prijs en offerte goedkeuren of tegenhouden</li>
              <li>Uitzonderingen en klachten</li>
              <li>Grenzen voor dierenwelzijn</li>
            </ul>
          </div>
        </div>
        <p>De AI rekent zelf geen prijs uit en verzint geen maten. Elk getal komt uit de vaste regels.</p>
      </section>

      <section aria-labelledby="proberen" className="space-y-3">
        <h2 id="proberen" className="text-xl font-bold">
          Wat kun je proberen?
        </h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Als klant: advies vragen aan de AI-assistent of zelf een hok samenstellen, met meteen een indicatieprijs, en een
            offerte aanvragen.
          </li>
          <li>
            Als medewerker: twee klaargezette aanvragen controleren, waarvan één zonder aantal kippen. Goedkeuren of
            tegenhouden, en pas na goedkeuren verzenden. Daarna ziet de klant de offerte.
          </li>
          <li>Als beheerder: de prijslijst bekijken en kiezen welke regels voor dierenwelzijn gelden.</li>
        </ul>
      </section>

      <section aria-labelledby="demo-of-echt" className="space-y-3">
        <h2 id="demo-of-echt" className="text-xl font-bold">
          Wat is demo en wat is echt?
        </h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Alle prijzen, modellen en onderdelen zijn verzonnen. Het zijn testprijzen.</li>
          <li>Alle aanvragen en klanten zijn verzonnen. Er staan geen echte klantgegevens in.</li>
          <li>De rollen Klant, Medewerker en Beheerder zijn een schakelaar. Er is geen echte inlog.</li>
          <li>Er wordt geen e-mail verstuurd en er wordt niets besteld.</li>
          <li>
            De 3D-studio bouwt voort op het Hok-Studio-prototype van Jorn. Je bouwt stap voor stap: eerst de ren, dan het
            nachthok en zijn plek, dan de binnenkant. De plek van het nachthok hoort bij je ontwerp en staat ook op de
            plattegrond en in de aanvraag. Waar je de inrichting neerzet, is alleen voor de weergave. De prijs volgt uit de
            aantallen en maten.
          </li>
          <li>Echt is alleen de code zelf. Die staat openbaar op GitHub, met de toetsen erbij.</li>
        </ul>
        <p>
          Er is nog geen nulmeting gedaan en er is nog niet met gebruikers getest. Wat wel getest is, staat in het{' '}
          <Link to="/testverslag">testverslag</Link>.
        </p>
      </section>

      <section aria-labelledby="uitzoeken" className="space-y-3">
        <h2 id="uitzoeken" className="text-xl font-bold">
          Wat nog uitgezocht moet worden
        </h2>
        <ul className="list-disc space-y-1 pl-5">
          {NOG_UITZOEKEN.map((punt) => (
            <li key={punt}>{punt}</li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="meer-lezen" className="space-y-3">
        <h2 id="meer-lezen" className="text-xl font-bold">
          Meer lezen
        </h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <a href={`${REPO_URL}/blob/main/docs/PRD.md`} rel="noreferrer">
              Het volledige plan (PRD)
            </a>
            . Dat beschrijft veel meer dan deze demo.
          </li>
          <li>
            <a href={`${REPO_URL}/blob/main/docs/ADR/0001-statische-demo-op-github-pages.md`} rel="noreferrer">
              Waarom dit een statische demo is
            </a>{' '}
            en wat later naar een server moet.
          </li>
          <li>
            <a href={`${REPO_URL}/blob/main/docs/STATUS.md`} rel="noreferrer">
              Wat af is en wat de volgende stap is
            </a>
            .
          </li>
        </ul>
      </section>
    </article>
  )
}
