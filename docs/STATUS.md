# Status

Laatst bijgewerkt: 11 december 2026, na de 3D-studio van Jorn. Volgende stap: stap voor stap bouwen (zie hieronder).

Dit bestand is het startpunt voor een nieuwe sessie. Lees daarna `README.md`, `docs/ADR/0001-statische-demo-op-github-pages.md` en `OPEN_QUESTIONS.md`.

## Doel en deadline

Een werkende en eerlijke demo van de Hok-Studio, live op GitHub Pages, vóór dinsdag 15 december 2026 17.00 uur. Ronde 1 tot en met 5 moeten dan af zijn. Ronde 6 en 7 zijn extra.

## Rondes

| Ronde | Inhoud | Stand |
| --- | --- | --- |
| 1 | Fundering en uitrol | Af |
| 2 | Kern: configuratieschema, regelmotor, prijsmotor, 18 golden cases | Af |
| 3 | Klant: advies-chat met demo-AI, wizard met 2D-schets, live prijs, aanvraag, offertepagina | Af |
| 4 | Medewerker en beheer: inbox, controleweergave, goedkeuren of tegenhouden, auditlog, catalogus, dashboard | Volgende stap |
| 5 | Testverslag en "Over dit project", controle op toegankelijkheid | Nog niet begonnen |
| 6 | Gemini via een Cloudflare Worker, met terugval op de demo-AI | Nog niet begonnen |
| 7 | 3D, alleen als er tijd over is | Af: 3D-studio op basis van het prototype van Jorn (op verzoek van Freek naar voren gehaald) |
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

## Wat af is (ronde 3)

Het deel voor de klant werkt, mobiel eerst. 113 toetsen, waarvan 39 nieuw.

- **Opslag** in `src/app/studioStore.ts`: Zustand met persist onder `hokstudio:studio`. Huidig ontwerp, aanvragen, offertes, auditlog en chat. `resetDemo()` zet nu ook deze opslag terug. Het voorvoegsel staat in `src/app/storage.ts`.
- **AI-laag** in `src/ai`, begin bij `index.ts`:
  - `types.ts`: `LLMProvider`, `ChatSession`, `CustomerProfile` (G1, zonder persoonsgegevens) en `ProposalCard`.
  - `tools.ts`: de tools uit bijlage D boven op `src/core`, plus `TOOL_DEFINITIONS` voor Gemini. De tools werken op het ontwerp van de sessie. `create_inquiry` zit niet in de chat: een aanvraag loopt via het formulier, zodat naam en e-mail nooit door de AI-laag gaan.
  - `demoProvider.ts`: vaste intenties op basis van F1 tot en met F5 en bijlage H. Stelt maximaal twee vragen per bericht, kan herstelvoorstellen toepassen (`apply_fix`) en verwijst door bij gezondheid, recht, klachten of twee keer niet begrijpen.
  - `guard.ts`: `checkNumbers`. Een bedrag mag alleen als het in de uitvoer van een tool staat (dus nooit uit het bericht van de klant). Een maat of aantal mag uit een tool of uit het bericht van de klant komen. Anders ziet de klant `BLOCKED_TEXT`.
  - `privacy.ts`: schermt e-mail, telefoon en postcode af voordat een bericht naar de AI gaat. De chat bewaart alleen de afgeschermde tekst.
  - `chat.ts`: `runChatTurn` doet afschermen, antwoorden, controleren en de terugval als de AI niet bereikbaar is (B10). Gemini in ronde 6 hoort ook door deze functie te gaan.
  - `systemPrompt.ts`: bijlage H, aangepast aan de naam Hok-Studio. Nog niet in gebruik, komt in ronde 6.
- **Pagina's** in `src/customer`: Start (`/`) met "Help me kiezen", "Zelf samenstellen" en twee voorbeelden, Advies (`/advies`), Samenstellen (`/samenstellen?stap=1` tot en met `6`), Aanvraag (`/aanvraag`) en de pagina met aanvraag of offerte (`/offerte/:ref`).
- **Gedeelde onderdelen** in `src/ui`: `Schets2D` (plattegrond op schaal met maten en een tekstbeschrijving), `PrijsPaneel` en `PrijsOpbouw`, `Meldingen` (drie niveaus met woord, teken en bron, plus "niet gecontroleerd") en `OntwerpSamenvatting`. Vaste schrijfwijzen staan in `labels.ts`.
- **Toetsen**: B1 (prijs in chat, configurator en offerte letterlijk gelijk, ook als je het voorstel uit de chat opent), B2 (verzonnen bedrag wordt tegengehouden, ook "50 euro" uit het bericht van de klant), F1 tot en met F5, afschermen, B10, de wizard, het formulier met toestemming en "offerteprijs" pas na een verzonden offerte (FR-404).
- **Wat de klant ziet**: zolang er geen verzonden offerte is, staat er "Indicatieprijs" en "Er is nog geen offerte". Elke aanvraag blijft nu op "Ontvangen" staan. De status verandert pas als het deel voor de medewerker er is.
- **Kleine aanpassing in de kern**: `footprint`, `fitsIn` en `formatDate`. Het herstellabel zegt nu "1 kip" in plaats van "1 kippen".
- **Gecontroleerd** op 390 px en 1280 px breed met headless Chrome. Op een echte telefoon nog niet.
- Nieuwe aannames A13 tot en met A16 staan in `OPEN_QUESTIONS.md`.

## 3D-studio (11 december 2026, op verzoek van Freek)

Jorn had een los prototype, "Kippenhuis Hok-Studio" (één HTML-bestand met three.js). Freek vond die weergave beter. De eerste 3D-versie met React Three Fiber (`Hok3D.tsx`, 10 december) is vervangen door een studio die op Jorns code gebaseerd is en aan onze stappen vastzit.

- **Wat er van Jorn in zit**: de modellen (pootjes, wanden van liggende planken, zadeldak, gaaspanelen met houten frame, nestkast met deksel, loopplank), de houttextuur, licht en schaduw, het raster van 25 cm, direct slepen op de grond, magnetisch aansluiten van nachthok en ren, de gizmo (Verplaatsen, Draaien, Maat), camerastanden, een onderdelenbibliotheek met klikken en slepen, dupliceren, verwijderen, ongedaan maken en opnieuw doen, en de sneltoetsen (Ctrl+Z, Ctrl+Shift+Z, Ctrl+D, Delete, Escape, G, R, S).
- **Hoe het aan de stappen vastzit**: de studio tekent alleen wat in het ontwerp (`Configuration`) staat. Alles wat je in de studio doet, gaat terug naar hetzelfde ontwerp. Een nestkast toevoegen verhoogt het aantal in stap 4, het nachthok groter slepen met Maat kiest de dichtstbijzijnde toegestane maat uit stap 2, en de prijs en meldingen rekenen meteen mee. Andersom volgt de studio elke keuze in de stappen. Ongedaan maken werkt voor allebei.
- **Bewust niet overgenomen**: losse onderdelen zonder prijsregel (houten wand, gaaspaneel, deur, dakpaneel, extra renmodule, losse loopplank), een vrije houtkleur per onderdeel, de knop Opslaan (alles wordt al vanzelf bewaard) en exporteren naar JSON. Reden: wat je ziet moet altijd kloppen met de prijs (leerdoel 1). De bibliotheek biedt daarom alleen nestkast, zitstok, slot en deuropener.
- **Opstelling**: waar je iets neerzet en hoe je het draait staat los van het ontwerp, in `layout` in de opslag. Die telt niet mee voor prijs of regels en gaat niet mee met een aanvraag (A8). De inrichting blijft binnen de wanden van het nachthok en beweegt mee met het nachthok.
- **Bestanden**: `src/three/opstelling.ts` (puur rekenwerk, zonder three.js, met toetsen), `src/three/bouw.ts` (de modellen), `src/three/HokStudio.ts` (scène, slepen, gizmo, camera), `src/three/Studio3D.tsx` (React en de knoppen in beeld), `src/ui/Weergave.tsx` (weergavekaart, bibliotheek en de balk van het gekozen onderdeel). Ongedaan maken staat in `src/app/studioStore.ts` (`history`, `undo`, `redo`, niet bewaard).
- **Indeling**: de weergave blijft in beeld terwijl je kiest. Met Vergroten wordt de studio schermvullend, met de prijs bovenaan. Bij stap 4 kijkt de studio vanzelf naar binnen. Voeg je in 3D een nestkast of zitstok toe, dan gaat hij ook naar de binnenkant. Op mobiel staat de bibliotheek alleen in de grote weergave. Op een touchscreen tik je eerst een onderdeel aan en sleep je daarna, zodat je niet per ongeluk het hok verschuift als je wilt draaien.
- **Zonder WebGL**: alleen de plattegrond met een melding (B9). De bibliotheek en ongedaan maken werken dan ook.
- React Three Fiber en drei zijn verwijderd. Het 3D-bestand is ongeveer 160 kB gezipt en wordt pas geladen als iemand de 3D-weergave opent.
- **Toetsen**: 130, waarvan 16 nieuw (opstelling, bibliotheek, verwijderen en dupliceren, schalen naar toegestane maten, de koppeling met stap 4 en de prijs, ongedaan maken).
- **Bekeken** in headless Chrome met SwiftShader (dat tekent wel frames) op 1280 en 390 px breed: stap 1, de binnenkant bij stap 4, de grote weergave, een Familiehok met isolatiedak, zwaar gaas, slot en deuropener, slepen van een nestkast, Ctrl+Z en een nestkast toevoegen (prijs ging van € 608,29 naar € 650,64). Geen fouten in de console. Op een echte telefoon en met een echte muis nog niet.

## Volgende stap: stap voor stap bouwen in de 3D-studio (besloten 11 december 2026)

Dit gaat vóór ronde 4. Nog niet begonnen.

**Wens van Freek.** Alles tegelijk kunnen slepen en aanpassen is onoverzichtelijk. Je bouwt het hok in vaste volgorde: eerst de ren (die staat altijd in het midden), dan kies je de maten van het nachthok en zet je het neer, dan ga je naar binnen. In elke stap kun je in 3D alleen bij het onderdeel van die stap.

**Besluiten van Freek (11 december).**
1. Het nachthok mag langs de buitenkant van de ren staan (vastklikken tegen links, rechts, achter of voor, met de kipdeur naar de ren) en ook binnen de ren. Geef ook knoppen per kant, voor mobiel en toetsenbord.
2. De plek van het nachthok wordt deel van het ontwerp. Plattegrond, buitenmaat (past het in de tuin, in de chat) en de aanvraag voor de medewerker tonen dezelfde opstelling. De prijs verandert niet.

**Voorstel stappen (7 in plaats van 6).**

| Stap | Formulier | 3D |
| --- | --- | --- |
| 1. Model en kippen | model, aantal kippen | voorbeeld van het model, niets te slepen |
| 2. Ren | breedte, diepte, gaas | alleen de ren, in het midden, niets te slepen |
| 3. Nachthok | breedte, diepte, hoogte, plek (knoppen per kant, binnen de ren) | ren en nachthok. Alleen het nachthok is te slepen, langs of in de ren |
| 4. Dak en kleur | dak, kleur | alleen kijken |
| 5. Inrichting en extra's | aantallen, extra's | binnenkant. Alleen nestkasten en zitstokken zijn te slepen. Bibliotheek alleen hier |
| 6. Bezorging en montage | zoals nu | alleen kijken |
| 7. Overzicht | zoals nu | alleen kijken |

**Weg.** De vrije gizmo (Verplaatsen, Draaien, Maat), kiezen en slepen van onderdelen buiten de huidige stap, de selectiebalk met maten en de bibliotheek in andere stappen. **Blijft.** Camerastanden, Vergroten, ongedaan maken en opnieuw doen, de plattegrond en B9 (zonder WebGL).

**Aanpak.**
- `src/core/types.ts`: optioneel veld voor de plek in `Configuration`, bijvoorbeeld `placement: { mode: 'langs' | 'binnen'; side: 'links' | 'rechts' | 'achter' | 'voor'; offset: number }` in mm. Ontbreekt het (oude ontwerpen, chat, golden cases), dan geldt de huidige opstelling: links naast de ren, achterkanten gelijk. De prijsmotor negeert het veld. De golden cases blijven gelijk.
- `src/core/config.ts`: `footprint()` rekent met de plek. Binnen de ren is de buitenmaat de ren zelf.
- `src/ui/Schets2D.tsx`: tekent het nachthok op dezelfde plek, ook gedraaid.
- `src/three/opstelling.ts`: de ren staat altijd op (0, 0). De stand van het nachthok komt uit `placement`. `renZijden` laat het gaas open waar het nachthok tegen de ren staat (alle vier de kanten). Staat het hok binnen de ren, dan blijft al het gaas staan. De opstelling in de opslag (`layout`) is dan alleen nog voor de inrichting.
- `src/three/HokStudio.ts`: een eigenschap `bewerkbaar: 'niets' | 'nachthok' | 'inrichting'` per stap. Het slepen van het nachthok volgt de rand van de ren of blijft binnen de ren. De gizmo kan weg.
- `src/ui/Weergave.tsx` en `src/customer/ConfiguratorPage.tsx`: 7 stappen, per stap wat in 3D te zien en te slepen is.
- Toetsen bijwerken die stapnummers gebruiken (`klant.test.tsx`: `stap=3`, `stap=4`, "Stap 1 van 6"). Nieuwe toetsen voor de plek in `footprint` en de plattegrond, en voor wat per stap te slepen is.
- `OPEN_QUESTIONS.md`: A8, A14 en A17 bijwerken.

**Nog te kiezen tijdens het bouwen.** Of de plek langs de ren in stappen van 10 of 25 cm gaat. Wat de 3D-weergave in stap 1 laat zien.

## Daarna: ronde 4 (medewerker en beheer)

- **Klaarzetten**: twee aanvragen met `source: 'seed'`, één volledige en één zonder aantal kippen (voor leerdoel 2). Zet ze klaar als de lijst leeg is, en ook na "Demo resetten".
- **Inbox** (`/medewerker`): lijst met status, en per aanvraag een controleweergave met de klantvraag, de gekozen onderdelen, de prijsopbouw en de meldingen bij elkaar.
- **Goedkeuren of tegenhouden**: een `Quote` maken met status `concept`, dan `goedgekeurd` of `tegengehouden`, en pas daarna `verzonden` (B3). Bij een blokkade alleen met een schriftelijke reden (B5). Een prijs of korting aanpassen alleen met reden (B4), via `options.manual_prices` en `options.adjustments` van de prijsmotor. Zet bij verzenden de status van de aanvraag op `offerte_klaar`. De klantpagina toont dan vanzelf "Offerteprijs".
- **Auditlog** zichtbaar maken. Er staan al regels in voor aanvragen, doorverwijzingen uit de chat en tegengehouden AI-antwoorden.
- **Beheer** (`/beheer`): catalogus, prijslijst met versie en datum, actieve welzijnsregelset kiezen (`welfareSet` in de opslag), en een dashboard dat eerlijk zegt dat er geen nulmeting is.
- Optioneel: de tools voor de medewerkersassistent (`summarize_inquiry`, `draft_quote_text`) met de demo-AI, door dezelfde controle op getallen.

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
