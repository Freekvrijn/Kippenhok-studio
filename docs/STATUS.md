# Status

Laatst bijgewerkt: 10 december 2026, na ronde 2.

Dit bestand is het startpunt voor een nieuwe sessie. Lees daarna `README.md`, `docs/ADR/0001-statische-demo-op-github-pages.md` en `OPEN_QUESTIONS.md`.

## Doel en deadline

Een werkende en eerlijke demo van de Hok-Studio, live op GitHub Pages, vóór dinsdag 15 december 2026 17.00 uur. Ronde 1 tot en met 5 moeten dan af zijn. Ronde 6 en 7 zijn extra.

## Rondes

| Ronde | Inhoud | Stand |
| --- | --- | --- |
| 1 | Fundering en uitrol | Af |
| 2 | Kern: configuratieschema, regelmotor, prijsmotor, 18 golden cases | Af |
| 3 | Klant: advies-chat met demo-AI, wizard met 2D-schets, live prijs, aanvraag, offertepagina | Volgende stap |
| 4 | Medewerker en beheer: inbox, controleweergave, goedkeuren of tegenhouden, auditlog, catalogus, dashboard | Nog niet begonnen |
| 5 | Testverslag en "Over dit project", controle op toegankelijkheid | Nog niet begonnen |
| 6 | Gemini via een Cloudflare Worker, met terugval op de demo-AI | Nog niet begonnen |
| 7 | 3D met React Three Fiber, alleen als er tijd over is | Nog niet begonnen |
| Slot | Portfolio `mindsetandgrowth` bijwerken en "Stand van zaken" in de AGENTS.md van het vak | Nog niet begonnen |

## Wat af is (ronde 1)

- Projectopzet met Vite, React, TypeScript, Tailwind en HashRouter. `base` is `/Kippenhok-studio/`.
- Banner met de demo-melding op elke pagina, `noindex`, neutraal thema met design tokens en een plaatshouder-logo.
- Demo-schakelaar Klant, Medewerker, Beheerder. De rol volgt uit het adres.
- Knop "Demo resetten". Die wist alle sleutels in localStorage die met `hokstudio:` beginnen.
- Pagina's: Start, Aanvragen, Catalogus en prijzen, Testverslag en Over dit project. Alleen "Over dit project" heeft al inhoud. De rest zegt eerlijk dat het nog niet gebouwd is.
- 15 toetsen (Vitest) voor de banner, noindex, de rollen en het resetten.
- GitHub Actions: lint, typecheck, toetsen, build en uitrol naar Pages.
- Docs: README, PRD-kopie, ADR 0001, OPEN_QUESTIONS en dit bestand.

## Besluiten van Freek (10 december 2026)

1. Gemini komt via een kleine tussenserver (Cloudflare Worker). De sleutel staat alleen daar.
2. De naam op de site is "Hok-Studio". Kippenhuis.nl staat alleen in de banner en op "Over dit project".
3. Gemini is ronde 6, na het testverslag en vóór 3D.

## Wat af is (ronde 2)

Alles staat in `src/core`, puur TypeScript zonder React. Begin bij `src/core/index.ts`.

- `types.ts`: alle typen. Een ontwerp is een `Configuration` (bijlage G2, vereenvoudigd: aantallen en geen posities).
- `data/`: de fictieve catalogus, de testprijslijst (`demo_testprijzen_2026_12@1`) en de regelsets als JSON.
- `bom.ts`: `buildBom(config)` maakt de stuklijst, zonder prijzen.
- `price.ts`: `priceConfiguration(config, options)` is de enige plek waar een bedrag wordt berekend. Alles in hele centen. De uitkomst is `{ ok: true, breakdown }` of `{ ok: false, problems, lines }`. Bij `ok: false` bestaat er geen totaal.
- Ontbreekt een prijs (kies kleur "op_maat"), dan stopt de motor en noemt hij het onderdeel. Een medewerker kan dat oplossen met `options.manual_prices`, altijd met reden. Kortingen gaan via `options.adjustments`, ook altijd met reden en als aparte regel.
- `rules.ts`: `validateConfiguration(config, { welfareSet })` geeft blokkades, waarschuwingen en tips met herstelvoorstellen. `applyFix(config, fix)` past een voorstel toe. Ontbreekt het aantal kippen, dan komt er een blokkade `aantal_kippen_ontbreekt` en een lijst `unchecked` met de regels die niet gecontroleerd zijn.
- `money.ts`: `formatEuro` en andere schrijfwijzen. Gebruik die overal, zodat een bedrag overal letterlijk gelijk is.
- `golden/prijs.golden.ts`: 18 golden cases met een handberekening in tekst. `BASIS`, `BASIS_MET_OPTIE` en `BASIS_ZONDER_PRIJS` zijn de drie gevallen voor leerdoel 1 (G01, G02, G03).
- 74 toetsen: golden cases, unit, regels en eigenschappen met 300 willekeurige ontwerpen.
- De twee bronnen voor dierenwelzijn zijn nagelezen. De getallen kloppen met de bron. Welke bron we volgen is nog niet besloten.

## Volgende stap: ronde 3 (klant)

Bouw het klantdeel op de kern. Mobiel eerst.

- **Opslag.** Een Zustand-store met persist (sleutel begint met `hokstudio:`) voor het huidige ontwerp, de aanvragen, de offertes en het auditlog. `resetDemo()` in `src/app/demoStore.ts` wist al alles met dat voorvoegsel. Zet in ronde 4 twee aanvragen klaar: één volledige en één zonder aantal kippen.
- **Wizard** (`/samenstellen`): model en aantal kippen, afmetingen, dak, gaas en kleur, inrichting en extra's, bezorging en montage, overzicht. Voeg de nieuwe paden toe aan `roleForPath` in `src/app/roles.ts`.
- **2D-schets** als SVG: plattegrond van nachthok en ren op schaal, met maten.
- **Live prijs** met uitklapbare opbouw, label "indicatieprijs", "testprijzen" en de datum van de prijslijst. Bij `ok: false`: geen bedrag, wel de melding wat ontbreekt.
- **Regelmeldingen** in drie niveaus met de knop voor het herstelvoorstel en de bron erbij.
- **AI-laag** in `src/ai`: interface `LLMProvider`, de tools uit bijlage D van de PRD boven op `src/core`, een `DemoProvider` met vaste intenties (voorbeeldgesprekken F1 tot en met F5 en de systeemprompt uit bijlage H) en een controle die elke AI-tekst tegenhoudt als er een bedrag of maat in staat die niet letterlijk uit een tool komt. Label elke AI-tekst als "AI-demo".
- **Advies-chat** (`/advies`) met knoppen voor snelle antwoorden en een kaart met het voorstel en "Open in de configurator".
- **Aanvraag** (`/aanvraag`): formulier dat vooraf is ingevuld met verzonnen gegevens, met de melding dat je geen echte gegevens invult. Daarna een bevestiging met referentienummer en status.
- **Offertepagina** voor de klant met print-CSS. Zolang een medewerker niet heeft goedgekeurd staat er "indicatieprijs" en is er geen offerte.
- Toetsen: de prijs in chat, configurator en offerte is op de cent gelijk (acceptatiecriterium B1). De controle op getallen houdt een verzonnen bedrag tegen (B2).

## Werkafspraken

- GitHub-account Freekvrijn. Zet `env -u GH_CONFIG_DIR` voor elke `gh`-opdracht en voor `git push`.
- Commits in deze repo gebruiken het noreply-adres van GitHub (lokale git-instelling van deze map).
- Dit is een los schoolproject. Raak niets van Banzu OS aan.
- Na elke ronde: `npm run check` groen, een gerichte commit met een Nederlandse boodschap, push naar `main`, de Actions-run groen, de live site gecontroleerd met `curl` (pagina, JS en CSS geven 200) en dit bestand bijgewerkt.
- Schrijfstijl: Nederlands, informeel, geen em-dash of en-dash. Verzin geen resultaten.
- Geen sleutel in de frontend, de repo of een chat.

## Live

- Site: https://freekvanrijn.nl/Kippenhok-studio/ (hoofdletter K). `freekvrijn.github.io/Kippenhok-studio/` stuurt daarheen door.
- http werkt ook en wordt niet automatisch doorgestuurd naar https. Dat is een instelling van het domein en valt buiten dit project.
- Pages-bron: GitHub Actions.

## Open acties voor Freek

- Bekijk de site na elke ronde op telefoon en laptop.
- Doe de test op papier met een groepsgenoot. Die is nog niet gedaan.
- Voor ronde 6: zorg voor een Cloudflare-account. De Gemini-sleutel zet je zelf in je eigen terminal als geheim, niet in een chat.
