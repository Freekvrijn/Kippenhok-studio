import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useStudioStore } from '../app/studioStore'
import { usePageTitle } from '../app/usePageTitle'
import {
  applyFix,
  catalog,
  coopPlacement,
  defaultConfiguration,
  findModel,
  fitsInsideRun,
  formatEuro,
  formatMeters,
  PLACEMENT_SIDES,
  PLACEMENT_STEP,
  placementRange,
  priceConfiguration,
  priceList,
  RUN_CLEARANCE,
  validateConfiguration,
  type Configuration,
  type Fix,
  type Placement,
  type Range,
} from '../core'
import { meldingenSamenvatting, Meldingen } from '../ui/Meldingen'
import { OntwerpSamenvatting } from '../ui/OntwerpSamenvatting'
import { PrijsPaneel } from '../ui/Prijs'
import { Weergave, type Stapweergave } from '../ui/Weergave'
import { MESH_LABELS, ROOF_LABELS, SIDE_LABELS, componentName, offsetText, placementText } from '../ui/labels'

/**
 * Je bouwt het hok in vaste volgorde: eerst de ren (die staat altijd in het midden), dan het nachthok en zijn plek,
 * dan de binnenkant. In elke stap kun je in 3D alleen bij het onderdeel van die stap.
 */
const STAPPEN: { titel: string; weergave: Stapweergave }[] = [
  { titel: 'Model en kippen', weergave: {} },
  { titel: 'Ren', weergave: { alleenRen: true } },
  { titel: 'Nachthok', weergave: { bewerkbaar: 'nachthok' } },
  { titel: 'Dak en kleur', weergave: {} },
  { titel: "Inrichting en extra's", weergave: { bewerkbaar: 'inrichting' } },
  { titel: 'Bezorging en montage', weergave: {} },
  { titel: 'Overzicht', weergave: {} },
]

/** Begin van een nieuw ontwerp: het kleinste model, zonder aantal kippen. De klant vult dat zelf in. */
export const START_ONTWERP: Configuration = defaultConfiguration('DEMO-STARTER', null)

function options(range: Range): number[] {
  const values: number[] = []
  for (let v = range.min; v <= range.max; v += range.step) values.push(v)
  return values
}

function Veld({ label, hint, children, htmlFor }: { label: string; hint?: string; children: ReactNode; htmlFor: string }) {
  return (
    <div className="space-y-1">
      <label htmlFor={htmlFor} className="block font-semibold">
        {label}
      </label>
      {children}
      {hint ? (
        <p id={`${htmlFor}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

function Keuzes<T extends string>({
  legend,
  name,
  value,
  items,
  onChange,
}: {
  legend: string
  name: string
  value: T
  items: { value: T; label: string; uitleg?: string; disabled?: boolean }[]
  onChange: (value: T) => void
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="font-semibold">{legend}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {items.map((item) => (
          <label
            key={item.value}
            className="flex cursor-pointer items-start gap-3 rounded-control border border-line bg-surface p-3 has-[:checked]:border-accent has-[:checked]:bg-accent-soft has-[:disabled]:cursor-not-allowed has-[:disabled]:text-muted"
          >
            <input
              type="radio"
              name={name}
              value={item.value}
              checked={value === item.value}
              disabled={item.disabled}
              onChange={() => onChange(item.value)}
              className="mt-1 accent-[var(--color-accent)]"
            />
            <span>
              <span className="block font-semibold">{item.label}</span>
              {item.uitleg ? <span className="block text-sm text-muted">{item.uitleg}</span> : null}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

function Aantal({ id, label, value, onChange, hint }: { id: string; label: string; value: number; onChange: (n: number) => void; hint?: string }) {
  return (
    <Veld label={label} htmlFor={id} hint={hint}>
      <div className="flex items-center gap-2">
        <button type="button" className="btn w-11 px-0" aria-label={`${label}: één minder`} onClick={() => onChange(Math.max(0, value - 1))}>
          −
        </button>
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={0}
          max={10}
          value={value}
          onChange={(e) => {
            const n = Number(e.target.value)
            if (Number.isInteger(n) && n >= 0 && n <= 10) onChange(n)
          }}
          aria-describedby={hint ? `${id}-hint` : undefined}
          className="min-h-11 w-20 rounded-control border border-line bg-surface px-3 text-center"
        />
        <button type="button" className="btn w-11 px-0" aria-label={`${label}: één meer`} onClick={() => onChange(Math.min(10, value + 1))}>
          +
        </button>
      </div>
    </Veld>
  )
}

/**
 * Plek van het nachthok: naast de ren of erin, tegen welke kant, en hoe ver verschoven.
 * Dezelfde keuze als slepen in de 3D-studio, maar ook met toetsenbord en op een telefoon.
 */
function PlekKeuze({ design, onChange }: { design: Configuration; onChange: (placement: Placement) => void }) {
  const plek = coopPlacement(design)
  const binnenKan = PLACEMENT_SIDES.filter((side) => fitsInsideRun(design, side))
  const range = placementRange(design, plek.mode, plek.side)
  const zijwaarts = plek.side === 'links' || plek.side === 'rechts'
  // Een andere keuze kan een verschuiving geven die niet meer past. coopPlacement rondt die af naar een toegestane plek.
  const zet = (wijziging: Partial<Placement>) => onChange(coopPlacement({ ...design, placement: { ...plek, ...wijziging } }))
  const pastNietMeer = design.placement?.mode === 'binnen' && plek.mode === 'langs'

  return (
    <fieldset className="space-y-4">
      <legend className="font-semibold">Plek van het nachthok</legend>
      <p className="text-sm text-muted">De ren staat in het midden. De kipdeur wijst altijd naar de ren. De plek verandert de prijs niet.</p>
      <Keuzes
        legend="Naast of in de ren"
        name="plek-modus"
        value={plek.mode}
        onChange={(mode) => zet(mode === 'binnen' && !binnenKan.includes(plek.side) ? { mode, side: binnenKan[0] } : { mode })}
        items={[
          { value: 'langs', label: 'Naast de ren', uitleg: 'Tegen de buitenkant van de ren.' },
          {
            value: 'binnen',
            label: 'In de ren',
            disabled: binnenKan.length === 0,
            uitleg:
              binnenKan.length === 0
                ? `Past niet: de ren is te klein. Voor de kipdeur moet ${formatMeters(RUN_CLEARANCE)} vrij blijven voor de loopplank.`
                : 'De ren wordt dan hoger dan het dak van het nachthok.',
          },
        ]}
      />
      <fieldset className="space-y-2">
        <legend className="font-semibold">{plek.mode === 'binnen' ? 'Tegen welke kant, binnen in de ren?' : 'Aan welke kant van de ren?'}</legend>
        <div className="grid grid-cols-4 gap-1">
          {PLACEMENT_SIDES.map((side) => {
            const kan = plek.mode === 'langs' || binnenKan.includes(side)
            return (
              <label
                key={side}
                title={kan ? undefined : 'Past hier niet in de ren'}
                className="flex min-h-11 cursor-pointer items-center justify-center rounded-control border border-line bg-surface px-2 text-sm font-semibold has-[:checked]:border-accent has-[:checked]:bg-accent has-[:checked]:text-on-accent has-[:disabled]:cursor-not-allowed has-[:disabled]:text-muted has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--color-focus)]"
              >
                <input
                  type="radio"
                  name="plek-kant"
                  value={side}
                  checked={plek.side === side}
                  disabled={!kan}
                  onChange={() => zet({ side })}
                  className="sr-only"
                />
                {SIDE_LABELS[side]}
              </label>
            )
          })}
        </div>
      </fieldset>
      {range.max > range.min ? (
        <div className="space-y-1">
          <label htmlFor="plek-verschuiving" className="block font-semibold">
            Verschuiven langs de ren
          </label>
          <input
            id="plek-verschuiving"
            type="range"
            min={range.min}
            max={range.max}
            step={PLACEMENT_STEP}
            value={plek.offset}
            aria-valuetext={offsetText(design, plek)}
            onChange={(e) => zet({ offset: Number(e.target.value) })}
            className="w-full accent-[var(--color-accent)]"
          />
          <p className="flex justify-between text-xs text-muted" aria-hidden="true">
            <span>{zijwaarts ? 'Achter' : 'Links'}</span>
            <span>{zijwaarts ? 'Voor' : 'Rechts'}</span>
          </p>
        </div>
      ) : null}
      <p className="text-sm">
        <span className="text-muted">Nu: </span>
        <span className="font-semibold">{placementText(design)}</span>
      </p>
      {pastNietMeer ? <p className="text-sm">Het nachthok past niet meer in de ren. Het staat nu naast de ren.</p> : null}
    </fieldset>
  )
}

export function ConfiguratorPage() {
  usePageTitle('Samenstellen')
  const stored = useStudioStore((s) => s.design)
  const source = useStudioStore((s) => s.designSource)
  const welfareSet = useStudioStore((s) => s.welfareSet)
  const layout = useStudioStore((s) => s.layout)
  const setDesign = useStudioStore((s) => s.setDesign)
  const clearDesign = useStudioStore((s) => s.clearDesign)
  const undo = useStudioStore((s) => s.undo)
  const redo = useStudioStore((s) => s.redo)
  const kanOngedaan = useStudioStore((s) => s.history.past.length > 0)
  const kanOpnieuw = useStudioStore((s) => s.history.future.length > 0)
  const [params, setParams] = useSearchParams()
  const titelRef = useRef<HTMLHeadingElement>(null)
  const eersteKeer = useRef(true)

  const design = stored ?? START_ONTWERP
  const model = findModel(design.model_id) ?? catalog.models[0]!
  const stap = Math.min(STAPPEN.length, Math.max(1, Number(params.get('stap')) || 1))

  // Eén berekening per wijziging. Dezelfde functies als in de chat en op de offerte (FR-409).
  const price = useMemo(() => priceConfiguration(design), [design])
  const validation = useMemo(() => validateConfiguration(design, { welfareSet }), [design, welfareSet])

  useEffect(() => {
    if (eersteKeer.current) {
      eersteKeer.current = false
      return
    }
    titelRef.current?.focus()
  }, [stap])

  function update(change: (draft: Configuration) => void) {
    const next = structuredClone(design)
    change(next)
    setDesign(next, source ?? 'configurator')
  }

  function fix(f: Fix) {
    setDesign(applyFix(design, f), source ?? 'configurator')
  }

  function naarStap(n: number) {
    setParams(n === 1 ? {} : { stap: String(n) })
  }

  function switchModel(id: string) {
    const base = defaultConfiguration(id, design.animal_profile.count, catalog, design.meta.created_at)
    update((d) => {
      d.model_id = id
      d.dimensions = base.dimensions
    })
  }

  const prijsKort = price.ok ? formatEuro(price.breakdown.total_incl_cents) : 'nog geen prijs'
  const toeslag = formatEuro(priceList.surcharges.custom_size)

  const maatVeld = (id: string, label: string, range: Range, value: number, set: (d: Configuration, v: number) => void) => (
    <Veld label={label} htmlFor={id}>
      <select
        id={id}
        value={value}
        onChange={(e) => update((d) => set(d, Number(e.target.value)))}
        className="min-h-11 w-full rounded-control border border-line bg-surface px-3"
      >
        {options(range).map((v) => (
          <option key={v} value={v}>
            {formatMeters(v)}
            {v === range.standard ? ' (standaard)' : ''}
          </option>
        ))}
      </select>
    </Veld>
  )

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <p className="eyebrow">Klant</p>
        <h1 className="text-3xl font-bold">Stel je hok samen</h1>
        {source === 'chat' ? (
          <p className="max-w-2xl text-muted">Dit ontwerp komt uit het advies van de AI-demo. Je kunt alles aanpassen.</p>
        ) : (
          <p className="max-w-2xl text-muted">Kies stap voor stap. De prijs en de meldingen rekenen direct mee.</p>
        )}
      </header>

      <nav aria-label="Stappen">
        <ol className="flex gap-1 overflow-x-auto pb-1">
          {STAPPEN.map((s, i) => {
            const n = i + 1
            const actief = n === stap
            return (
              <li key={s.titel} className="shrink-0">
                <button
                  type="button"
                  onClick={() => naarStap(n)}
                  aria-current={actief ? 'step' : undefined}
                  className={`rounded-control border px-3 py-2 text-sm font-semibold ${
                    actief ? 'border-accent bg-accent text-on-accent' : 'border-line bg-surface text-ink'
                  }`}
                >
                  {n}. {s.titel}
                </button>
              </li>
            )
          })}
        </ol>
      </nav>

      {/* Eén korte melding voor de schermlezer bij elke wijziging (B13). */}
      <p className="sr-only" role="status" aria-live="polite">
        Indicatieprijs: {prijsKort}. Meldingen: {meldingenSamenvatting(validation)}.
      </p>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)]">
        {/* De weergave blijft in beeld terwijl je kiest: bovenaan op mobiel, links op een groter scherm.
            Wat je in de 3D-studio doet, gaat naar hetzelfde ontwerp als de stappen. */}
        <div className="sticky top-0 z-10 -mx-4 bg-paper px-4 py-2 has-[[data-groot]]:z-50 lg:top-4 lg:mx-0 lg:self-start lg:p-0">
          <Weergave
            config={design}
            {...STAPPEN[stap - 1]!.weergave}
            studio={{
              opstelling: layout,
              wijzig: (config, opstelling) => setDesign(config, source ?? 'configurator', opstelling),
              ongedaanMaken: undo,
              opnieuwDoen: redo,
              kanOngedaan,
              kanOpnieuw,
              prijs: prijsKort,
            }}
          />
          <p className="mt-3 hidden items-baseline justify-between rounded-card border border-line bg-surface px-4 py-3 lg:flex">
            <span className="text-sm text-muted">Indicatieprijs, inclusief btw</span>
            <span className="text-xl font-bold tabular-nums">{prijsKort}</span>
          </p>
        </div>

        <div className="min-w-0 space-y-6">
          <section aria-labelledby="stap-titel" className="card space-y-5">
            <h2 id="stap-titel" ref={titelRef} tabIndex={-1} className="text-xl font-bold">
              Stap {stap} van {STAPPEN.length}: {STAPPEN[stap - 1]!.titel}
            </h2>

            {stap === 1 ? (
              <>
                <Keuzes
                  legend="Model"
                  name="model"
                  value={design.model_id}
                  onChange={switchModel}
                  items={catalog.models.map((m) => ({ value: m.id, label: m.name, uitleg: m.description }))}
                />
                <Veld
                  label="Aantal kippen"
                  htmlFor="aantal-kippen"
                  hint="Weet je het nog niet? Laat het leeg. Dan kan niet gecontroleerd worden of het hok groot genoeg is, en vraagt een medewerker het na."
                >
                  <input
                    id="aantal-kippen"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={100}
                    value={design.animal_profile.count ?? ''}
                    aria-describedby="aantal-kippen-hint"
                    onChange={(e) => {
                      const n = Number(e.target.value)
                      const count = e.target.value === '' || !Number.isInteger(n) || n < 1 ? null : Math.min(n, 100)
                      update((d) => {
                        d.animal_profile.count = count
                      })
                    }}
                    className="min-h-11 w-28 rounded-control border border-line bg-surface px-3"
                  />
                </Veld>
              </>
            ) : null}

            {stap === 2 ? (
              <>
                <p className="text-sm text-muted">De ren staat in het midden. In de volgende stap zet je het nachthok ertegen of erin.</p>
                <fieldset className="space-y-3">
                  <legend className="font-semibold">Maten van de ren</legend>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {maatVeld('ren-breedte', 'Breedte', model.run.w, design.dimensions.run.w, (d, v) => (d.dimensions.run.w = v))}
                    {maatVeld('ren-diepte', 'Diepte', model.run.d, design.dimensions.run.d, (d, v) => (d.dimensions.run.d = v))}
                  </div>
                </fieldset>
                <Keuzes
                  legend="Gaas van de ren"
                  name="gaas"
                  value={design.materials.mesh}
                  onChange={(v) => update((d) => void (d.materials.mesh = v))}
                  items={[
                    { value: 'standard', label: MESH_LABELS.standard },
                    { value: 'heavy', label: MESH_LABELS.heavy, uitleg: 'Beter tegen een vos of marter.' },
                  ]}
                />
              </>
            ) : null}

            {stap === 3 ? (
              <>
                <p className="text-sm text-muted">
                  Wijkt het nachthok af van de standaardmaat, dan komt er een maatwerktoeslag van {toeslag} exclusief btw bij.
                </p>
                <fieldset className="space-y-3">
                  <legend className="font-semibold">Maten van het nachthok</legend>
                  <div className="grid gap-3 sm:grid-cols-3">
                    {maatVeld('nachthok-breedte', 'Breedte', model.coop.w, design.dimensions.coop.w, (d, v) => (d.dimensions.coop.w = v))}
                    {maatVeld('nachthok-diepte', 'Diepte', model.coop.d, design.dimensions.coop.d, (d, v) => (d.dimensions.coop.d = v))}
                    {maatVeld('nachthok-hoogte', 'Hoogte', model.coop.h, design.dimensions.coop.h, (d, v) => (d.dimensions.coop.h = v))}
                  </div>
                </fieldset>
                <PlekKeuze design={design} onChange={(placement) => update((d) => void (d.placement = placement))} />
              </>
            ) : null}

            {stap === 4 ? (
              <>
                <Keuzes
                  legend="Dak"
                  name="dak"
                  value={design.materials.roof}
                  onChange={(v) => update((d) => void (d.materials.roof = v))}
                  items={[
                    { value: 'standard', label: ROOF_LABELS.standard },
                    { value: 'insulated', label: ROOF_LABELS.insulated, uitleg: 'Warmer in de winter.' },
                  ]}
                />
                <Keuzes
                  legend="Kleur"
                  name="kleur"
                  value={design.materials.color}
                  onChange={(v) => update((d) => void (d.materials.color = v))}
                  items={catalog.colors.map((c) => ({
                    value: c.id,
                    label: c.name,
                    uitleg: c.sku ? 'Hiervoor staat nog geen prijs in de prijslijst. Een medewerker bepaalt de prijs.' : 'Zonder meerprijs.',
                  }))}
                />
              </>
            ) : null}

            {stap === 5 ? (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Aantal
                    id="nestkasten"
                    label="Nestkasten"
                    hint="Eén nestkast is bedoeld voor 3 kippen."
                    value={design.parts.nest_boxes}
                    onChange={(n) => update((d) => void (d.parts.nest_boxes = n))}
                  />
                  <Aantal
                    id="zitstokken"
                    label="Zitstokken van 100 cm"
                    hint="Reken op 25 cm zitstok per kip."
                    value={design.parts.perches}
                    onChange={(n) => update((d) => void (d.parts.perches = n))}
                  />
                </div>
                <fieldset className="space-y-2">
                  <legend className="font-semibold">Extra's</legend>
                  {catalog.extras.map((sku) => (
                    <label key={sku} className="flex cursor-pointer items-center gap-3 rounded-control border border-line bg-surface p-3">
                      <input
                        type="checkbox"
                        checked={design.extras.includes(sku)}
                        onChange={(e) =>
                          update((d) => {
                            d.extras = e.target.checked ? [...d.extras, sku] : d.extras.filter((x) => x !== sku)
                          })
                        }
                        className="h-5 w-5 accent-[var(--color-accent)]"
                      />
                      <span className="font-semibold">{componentName(sku)}</span>
                    </label>
                  ))}
                </fieldset>
              </>
            ) : null}

            {stap === 6 ? (
              <>
                <Keuzes
                  legend="Bezorging"
                  name="bezorging"
                  value={design.delivery.type === 'pickup' ? 'pickup' : (design.delivery.postal_area ?? 'AREA_A')}
                  onChange={(v) =>
                    update((d) => {
                      d.delivery =
                        v === 'pickup'
                          ? { type: 'pickup', postal_area: null, mounting: d.delivery.mounting }
                          : { type: 'delivery', postal_area: v, mounting: d.delivery.mounting }
                    })
                  }
                  items={[
                    { value: 'AREA_A', label: 'Bezorgen in regio A', uitleg: `${formatEuro(priceList.delivery.AREA_A)} exclusief btw. Verzonnen gebied.` },
                    { value: 'AREA_B', label: 'Bezorgen in regio B', uitleg: `${formatEuro(priceList.delivery.AREA_B)} exclusief btw. Verzonnen gebied.` },
                    { value: 'pickup', label: 'Zelf ophalen', uitleg: 'Geen bezorgkosten.' },
                  ]}
                />
                <label className="flex cursor-pointer items-center gap-3 rounded-control border border-line bg-surface p-3">
                  <input
                    type="checkbox"
                    checked={design.delivery.mounting}
                    onChange={(e) => update((d) => void (d.delivery.mounting = e.target.checked))}
                    className="h-5 w-5 accent-[var(--color-accent)]"
                  />
                  <span>
                    <span className="block font-semibold">{componentName('DEMO-MONT')}</span>
                    <span className="block text-sm text-muted">Kan alleen als we het hok bezorgen.</span>
                  </span>
                </label>
              </>
            ) : null}

            {stap === 7 ? (
              <>
                <OntwerpSamenvatting config={design} />
                <div className="flex flex-wrap gap-3">
                  <Link to="/aanvraag" className="btn btn-primary">
                    Offerte aanvragen
                  </Link>
                  <button type="button" className="btn" onClick={() => { clearDesign(); naarStap(1) }}>
                    Opnieuw beginnen
                  </button>
                </div>
                {validation.blocking > 0 ? (
                  <p className="text-sm">
                    Er is een blokkade. Je kunt toch een offerte aanvragen. Een medewerker kijkt ernaar en beslist.
                  </p>
                ) : null}
              </>
            ) : null}

            <div className="flex justify-between gap-3 border-t border-line pt-4">
              {stap > 1 ? (
                <button type="button" className="btn" onClick={() => naarStap(stap - 1)}>
                  Vorige
                </button>
              ) : (
                <span />
              )}
              {stap < STAPPEN.length ? (
                <button type="button" className="btn btn-primary" onClick={() => naarStap(stap + 1)}>
                  Volgende: {STAPPEN[stap]!.titel.toLowerCase()}
                </button>
              ) : null}
            </div>
          </section>

          <PrijsPaneel price={price} kind="indicatieprijs" />
          <Meldingen validation={validation} onFix={fix} />
        </div>
      </div>

      {/* Prijsbalk op mobiel die onderaan blijft staan (PRD 14.3, K2). Sticky in plaats van fixed, zodat hij de voettekst niet bedekt. */}
      <div className="no-print sticky bottom-0 z-20 -mx-4 border-t border-line bg-surface lg:hidden">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <p className="text-sm">
            <span className="block text-xs text-muted">Indicatieprijs</span>
            <span className="text-lg font-bold tabular-nums">{prijsKort}</span>
          </p>
          <button
            type="button"
            className="btn"
            onClick={() => {
              const el = document.getElementById('prijs')
              el?.scrollIntoView?.({ behavior: 'smooth' })
              el?.focus()
            }}
          >
            Opbouw en meldingen
          </button>
        </div>
      </div>
    </div>
  )
}
