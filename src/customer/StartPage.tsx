import { Link, useNavigate } from 'react-router-dom'
import { designForProfile, emptyProfile } from '../ai'
import { useStudioStore, type InquiryStatus } from '../app/studioStore'
import { usePageTitle } from '../app/usePageTitle'
import { DEFAULT_WELFARE_SET, findModel, formatDate } from '../core'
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

/** Voorbeelden, gemaakt met dezelfde vaste regels als de assistent. Zo passen ze bij de actieve welzijnsregels. */
const VOORBEELDEN = [
  { titel: 'Starterhok voor 3 kippen', kippen: 3 },
  { titel: 'Familiehok voor 6 kippen', kippen: 6 },
].map((v) => {
  const profile = emptyProfile()
  profile.animals.count_now = v.kippen
  return { ...v, config: designForProfile(profile, v.kippen, DEFAULT_WELFARE_SET, '2026-12-10T12:00:00Z').config }
})

const STATUS_LABEL: Record<InquiryStatus, string> = {
  ontvangen: 'Ontvangen',
  in_behandeling: 'In behandeling',
  offerte_klaar: 'Offerte klaar',
  geaccepteerd: 'Geaccepteerd',
  verlopen: 'Verlopen',
}

export function StartPage() {
  usePageTitle('Start')
  const navigate = useNavigate()
  const setDesign = useStudioStore((s) => s.setDesign)
  const inquiries = useStudioStore((s) => s.inquiries)

  function kiesVoorbeeld(config: (typeof VOORBEELDEN)[number]['config']) {
    setDesign({ ...structuredClone(config), meta: { source: 'configurator', created_at: new Date().toISOString() } }, 'voorbeeld')
    navigate('/samenstellen')
  }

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

      <section aria-labelledby="beginnen-titel" className="space-y-4">
        <h2 id="beginnen-titel" className="text-xl font-bold">
          Hoe wil je beginnen?
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Link to="/advies" className="card block text-ink no-underline hover:border-accent">
            <span className="block text-lg font-bold">Help me kiezen</span>
            <span className="mt-1 block text-muted">Beantwoord een paar vragen. De assistent doet een voorstel.</span>
          </Link>
          <Link to="/samenstellen" className="card block text-ink no-underline hover:border-accent">
            <span className="block text-lg font-bold">Zelf samenstellen</span>
            <span className="mt-1 block text-muted">Kies stap voor stap. De prijs rekent direct mee.</span>
          </Link>
          <div className="card space-y-2">
            <p className="text-lg font-bold">Begin met een voorbeeld</p>
            {VOORBEELDEN.map((v) => (
              <button key={v.titel} type="button" className="btn w-full justify-start" onClick={() => kiesVoorbeeld(v.config)}>
                {v.titel}
              </button>
            ))}
          </div>
        </div>
      </section>

      {inquiries.length > 0 ? (
        <section aria-labelledby="aanvragen-titel" className="space-y-3">
          <h2 id="aanvragen-titel" className="text-xl font-bold">
            Je aanvragen in deze browser
          </h2>
          <ul className="divide-y divide-line rounded-card border border-line bg-surface">
            {inquiries.map((i) => (
              <li key={i.ref} className="flex flex-wrap items-center justify-between gap-2 p-4">
                <span>
                  <Link to={`/offerte/${i.ref}`} className="font-semibold">
                    {i.ref}
                  </Link>
                  <span className="text-muted">
                    {' · '}
                    {findModel(i.config.model_id)?.name ?? i.config.model_id}, {formatDate(i.created_at)}
                  </span>
                </span>
                <span className="rounded-full border border-line px-2 py-0.5 text-sm">{STATUS_LABEL[i.status]}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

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
          Het deel voor de klant werkt: advies, samenstellen met prijs en een aanvraag. Het controleren en goedkeuren
          door een medewerker komt in de volgende ronde. Tot die tijd blijft elke aanvraag op "Ontvangen" staan.
        </p>
        <p>
          Wil je weten wat dit project is en wat nog uitgezocht moet worden? Lees dan <Link to="/over">Over dit project</Link>.
        </p>
      </InOpbouw>
    </div>
  )
}
