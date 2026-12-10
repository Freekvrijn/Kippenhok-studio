import { Link } from 'react-router-dom'
import { usePageTitle } from '../app/usePageTitle'
import { InOpbouw } from '../ui/InOpbouw'

const STAPPEN = [
  {
    nr: 1,
    titel: 'Advies',
    tekst: 'Een AI-assistent vraagt naar je kippen, je tuin en je wensen en doet een voorstel.',
  },
  {
    nr: 2,
    titel: 'Samenstellen en prijs',
    tekst: "Je kiest formaat, materiaal, kleur en extra's. De prijs rekent direct mee, volgens vaste prijsregels.",
  },
  {
    nr: 3,
    titel: 'Offerte',
    tekst: 'Er komt een concept-offerte klaar te staan. Een medewerker keurt die goed of houdt hem tegen.',
  },
]

export function StartPage() {
  usePageTitle('Start')

  return (
    <div className="space-y-10">
      <section className="space-y-4">
        <p className="eyebrow">Klant</p>
        <h1 className="max-w-2xl text-3xl leading-tight font-bold sm:text-4xl">
          Stel zelf je kippenhok samen en zie meteen de prijs
        </h1>
        <p className="max-w-2xl text-lg text-muted">
          In de Hok-Studio krijg je advies, kies je zelf de onderdelen en vraag je een offerte aan. Een medewerker
          controleert elke prijs en offerte voordat die naar je toe gaat.
        </p>
      </section>

      <section aria-labelledby="stappen-titel" className="space-y-4">
        <h2 id="stappen-titel" className="text-xl font-bold">
          Zo werkt het in drie stappen
        </h2>
        <ol className="grid gap-4 sm:grid-cols-3">
          {STAPPEN.map((stap) => (
            <li key={stap.nr} className="card">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-accent-soft font-bold text-accent-strong"
              >
                {stap.nr}
              </span>
              <h3 className="mt-3 font-bold">
                <span className="sr-only">Stap {stap.nr}: </span>
                {stap.titel}
              </h3>
              <p className="mt-1 text-muted">{stap.tekst}</p>
            </li>
          ))}
        </ol>
      </section>

      <InOpbouw>
        <p>
          Deze demo wordt in rondes gebouwd. De fundering staat. Het advies, het samenstellen met prijs en de offerte
          komen in de volgende rondes.
        </p>
        <p>
          Wil je weten wat dit project is en wat nog uitgezocht moet worden? Lees dan <Link to="/over">Over dit project</Link>.
        </p>
      </InOpbouw>
    </div>
  )
}
