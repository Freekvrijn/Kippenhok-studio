# Status

Laatst bijgewerkt: 13 december 2026, na de knop "Vraag de AI" en systeemprompt versie 6. Ronde 1 tot en met 6 zijn af en live. Volgende stap: de slotronde (zie "Volgende sessie").

Dit bestand is het startpunt voor een nieuwe sessie. Lees daarna `README.md`, `docs/ADR/0001-statische-demo-op-github-pages.md` en `OPEN_QUESTIONS.md`.

## Doel en deadline

Een werkende en eerlijke demo van de Hok-Studio, live op GitHub Pages, vóór dinsdag 15 december 2026 17.00 uur. Ronde 1 tot en met 5 moeten dan af zijn. Ronde 6 en 7 zijn extra.

## Rondes

| Ronde | Inhoud | Stand |
| --- | --- | --- |
| 1 | Fundering en uitrol | Af |
| 2 | Kern: configuratieschema, regelmotor, prijsmotor, 18 golden cases | Af |
| 3 | Klant: advies-chat met demo-AI, wizard met 2D-schets, live prijs, aanvraag, offertepagina | Af |
| 4 | Medewerker en beheer: inbox, controleweergave, goedkeuren of tegenhouden, auditlog, catalogus, dashboard | Af |
| 5 | Testverslag en "Over dit project", controle op toegankelijkheid | Af |
| 6 | Gemini via een Cloudflare Worker, met terugval op de demo-AI | Af en live sinds 13 december (Worker `https://hok-studio-ai.freekvanrijn.workers.dev`) |
| 7 | 3D, alleen als er tijd over is | Af: 3D-studio op basis van het prototype van Jorn, met stap voor stap bouwen (op verzoek van Freek naar voren gehaald) |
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
- **Let op**: de gizmo, het vrij verplaatsen van nachthok en ren en de selectiebalk met maten zijn er sinds 11 december weer uit. Zie de sectie hieronder.
- **Bekeken** in headless Chrome met SwiftShader (dat tekent wel frames) op 1280 en 390 px breed: stap 1, de binnenkant bij stap 4, de grote weergave, een Familiehok met isolatiedak, zwaar gaas, slot en deuropener, slepen van een nestkast, Ctrl+Z en een nestkast toevoegen (prijs ging van € 608,29 naar € 650,64). Geen fouten in de console. Op een echte telefoon en met een echte muis nog niet.

## Wat af is: stap voor stap bouwen in de 3D-studio (11 december 2026)

**Wens van Freek.** Alles tegelijk kunnen slepen en aanpassen was onoverzichtelijk. Nu bouw je het hok in vaste volgorde: eerst de ren (die staat altijd in het midden), dan het nachthok en zijn plek, dan de binnenkant. In elke stap kun je in 3D alleen bij het onderdeel van die stap.

**Stappen (7 in plaats van 6).**

| Stap | Formulier | 3D |
| --- | --- | --- |
| 1. Model en kippen | model, aantal kippen | het hele ontwerp, alleen kijken |
| 2. Ren | breedte, diepte, gaas | alleen de ren, rondom gaas, alleen kijken |
| 3. Nachthok | breedte, diepte, hoogte | ren en nachthok. Alleen het nachthok is te slepen, langs of in de ren |
| 4. Dak en kleur | dak, kleur | alleen kijken |
| 5. Inrichting en extra's | aantallen, extra's | binnenkant. Alleen nestkasten en zitstokken zijn te slepen. Bibliotheek alleen hier |
| 6. Bezorging en montage | zoals eerst | alleen kijken |
| 7. Overzicht | zoals eerst | alleen kijken |

**Plek van het nachthok (besluiten 1 en 2 van Freek).**
- `src/core/placement.ts`: `placement` in het ontwerp is `{ mode: 'langs' | 'binnen'; side: 'links' | 'rechts' | 'achter' | 'voor'; offset }` in mm. Lees de plek altijd via `coopPlacement(config)`: die rondt af op stappen van 10 cm, houdt de verschuiving binnen de grenzen en zet het nachthok naast de ren als het er niet meer in past. `planLayout(config)` geeft ren, nachthok en buitenmaat van bovenaf. Plattegrond, buitenmaat (`footprint`, dus ook de chat), 3D en de samenvatting gebruiken allemaal deze functie.
- Zonder plek (oude ontwerpen, chat, golden cases) staat het nachthok links naast de ren, achterkanten gelijk. De prijsmotor en de regelmotor kijken niet naar de plek. De golden cases zijn gelijk gebleven.
- De kipdeur wijst altijd naar de ren. Rechts is het nachthok gespiegeld (werkdeur blijft voor), achter en voor staat het een kwartslag gedraaid (werkdeur links). In de ren staat het tegen de gekozen kant, met de kipdeur naar binnen.
- Naast de ren ligt de kortste van de twee helemaal langs de langste. In de ren mag alleen als het past, met 60 cm vrij voor de loopplank (A18). Dan is de ren 10 cm hoger dan de nok van het dak en krijgt hij rondom gaas.
- **Geen knoppen voor de plek (Freek, 11 december, na het bekijken).** De knoppen naast of in de ren, per kant en de schuif zijn weer weg: je sleept het nachthok in 3D precies waar je het wilt. Gevolg: zonder WebGL of met alleen een toetsenbord blijft het nachthok staan waar het staat (zonder plek: links naast de ren). De plattegrond, de samenvatting en de aanvraag tonen de plek wel.
- De aanvraag en de offertepagina tonen "Plek nachthok" en "Buitenmaat" in de samenvatting, en de plattegrond tekent dezelfde opstelling. De aanvraag bewaart `placement`, dus de medewerker in ronde 4 ziet hetzelfde.

**3D-studio.**
- `HokStudio.ts` heeft `bewerkbaar: 'niets' | 'nachthok' | 'inrichting'` en `alleenRen`. Klikken en slepen werkt alleen op wat in die stap bewerkbaar is. Gaas of een ander onderdeel ervoor telt niet mee.
- Slepen van het nachthok kiest steeds de dichtstbijzijnde toegestane plek (`nearestPlacement`): het glijdt langs de rand van de ren, gaat om de hoek en kan de ren in. Pas bij loslaten gaat de plek naar het ontwerp, dus één keer ongedaan maken zet hem terug.
- De ren staat altijd op (0, 0). `renZijden` laat het gaas open aan de kant waar het nachthok tegen de ren staat (alle vier de kanten). De opstelling in de opslag (`layout`) is nu alleen nog voor de inrichting. Een oude opstelling met `nachthok` of `ren` wordt genegeerd.
- Weg: de gizmo (Verplaatsen, Draaien, Maat, sneltoetsen G, R en S), magnetisch aansluiten, schalen in 3D en de selectiebalk met maten. Na het bekijken door Freek ook weg, omdat het te uitgebreid was: de tekst onder de weergave, de knop Binnenkant (stap 5 kijkt vanzelf naar binnen), de camerastanden Voor en Zij, het vinkje "Vastklikken op raster" (het raster van 5 cm staat altijd aan), de uitlegregel bij de onderdelen, de introzin in stap 2 en Dupliceren in de balk (de knop + Nestkast doet hetzelfde, Ctrl+D werkt nog).
- Gebleven: slepen, 3D en Plattegrond, Beginstand en Boven, Vergroten, ongedaan maken en opnieuw doen, de melding zonder WebGL (B9), de maatwerktoeslag in stap 3 en een korte uitleg linksboven in 3D. In stap 5 is er nog een smalle balk voor een gekozen nestkast of zitstok: naam, draaien, verwijderen.
- Kijk je in stap 5 in een nachthok dat in de ren staat, dan is de ren verborgen. Anders zit het gaas in de weg.
- Bij een stap waarin je iets anders ziet (stap 2, of de binnenkant) gaat de camera naar de beginstand van die stap.
- `PCFSoftShadowMap` vervangen door `PCFShadowMap`. Deze versie van three.js deed dat al zelf, maar gaf een waarschuwing in de console.

**Gekozen tijdens het bouwen.** De plek gaat in stappen van 10 cm, net als de maten van het nachthok. Dan zijn beide uiteinden altijd te kiezen (bij 25 cm niet). Stap 1 laat in 3D het hele ontwerp zien, zonder iets te slepen: dat is het voorbeeld van het model met de standaardmaten.

**Toetsen**: 147 (was 130). Na het weghalen van de knoppen zijn 4 toetsen voor de knoppen vervallen en is er 1 bij gekomen die controleert dat ze weg zijn. Eerst waren het er 150. Nieuw: de plek in de kern (buitenmaat per kant, verschuiving en afronden, in de ren alleen als het past, kipdeur naar de ren, slepen naar de dichtstbijzijnde plek, prijs en regels onveranderd), 3D (draaien en spiegelen, gaas per kant, hogere ren, wat per stap te slepen is) en de klantschermen (7 stappen, knoppen per kant met ongedaan maken, schuif, "In de ren" uitgeschakeld, aanvraag en offertepagina met dezelfde plek). Vervallen: de 3 toetsen voor magnetisch aansluiten en schalen.

**Bekeken** in headless Chrome met SwiftShader op 1280 en 390 px breed, met muisbewegingen via het DevTools-protocol: in stap 1, 2 en 4 is niets te pakken; in stap 3 alleen het nachthok. Het nachthok slepen naar achter de ren gaf `achter`, verschuiving 0,7 m, en daarna naar het midden `binnen`. Knoppen Rechts en Voor (inmiddels weg), ongedaan maken, de schuif (inmiddels weg) en de plattegrond bij zeven opstellingen (ook een Familiehok dat langer is dan de ren). In stap 5 een nestkast slepen: de plek werd bewaard en de balk toonde geen maten. Geen fouten of waarschuwingen in de console. Op een echte telefoon en met een echte muis nog niet.

**Live** (11 december): eerst commit `f24587d` (run 48781931845), daarna de rustiger versie in commit `00469f9` (run 48783203870), allebei groen. Gecontroleerd met `curl`: de pagina, `index-DTm4_kFA.js` (gelijk aan de lokale build) en `index-DpSaKbCO.css` geven 200. De schuif staat niet meer in de live bundel, "Plek nachthok" wel. De live site is niet in een browser doorgeklikt. Dat is gedaan op de lokale build.

## Wat af is (ronde 4, 13 december 2026)

Het deel voor de medewerker en de beheerder werkt. 183 toetsen, waarvan 36 nieuw in `src/backoffice/medewerker.test.tsx`.

- **Klaargezette aanvragen** (`src/app/seeds.ts`): `HS-2026-0001` (Starterhok, 4 kippen, hetzelfde ontwerp als golden case G06, dus € 879,91 zoals de handberekening) en `HS-2026-0002` (Familiehok zonder aantal kippen, voor leerdoel 2). Ze staan er meteen, na "Demo resetten" weer, en ze komen er ook bij in een browser van vóór ronde 4 (`merge` in de opslag). Eigen aanvragen blijven dan staan.
- **Inbox** (`/medewerker`): nieuwste bovenaan, met model, aantal kippen, datum, prijs, blokkades en status (Nieuw, Concept, Goedgekeurd, Tegengehouden, Verzonden).
- **Controleweergave** (`/medewerker/aanvraag/:ref`): klantvraag (opmerking, verzonnen gegevens, gesprek als de klant dat meestuurde), gekozen onderdelen met plattegrond, meldingen, prijsopbouw, de beslissing en het logboek van die aanvraag. Opent een medewerker de aanvraag, dan komt er een concept-offerte (`OF-2026-0001`) en ziet de klant "In behandeling" (A20).
- **Beslissen** (in `src/app/studioStore.ts`): `startReview`, `addAdjustment`, `setManualPrice`, `approveQuote`, `holdQuote` en `sendQuote`. Elke actie weigert met een melding als het niet mag:
  - Verzenden kan alleen na goedkeuren. Anders weigert de app en staat "verzenden geweigerd" in het logboek (B3).
  - Bij een blokkade kun je alleen goedkeuren met een schriftelijke reden. Die staat als uitzondering bij de offerte (B5).
  - Tegenhouden kan alleen met een reden.
  - Korting of toeslag alleen met reden, als aparte regel via `options.adjustments`. Het logboek noemt het totaal oud en nieuw (B4). Een onderdeel zonder prijs krijgt een handmatige prijs met reden via `options.manual_prices`. Zonder prijs kun je niet goedkeuren.
  - Na verzenden staat de aanvraag op `offerte_klaar`. De klant ziet dan "Offerte klaar", de titel "Offerte OF-..." en "Offerteprijs". De reden van een korting ziet alleen de medewerker (A22).
- **Logboek** (`/medewerker/logboek`): alles, nieuwste bovenaan, met tijd, wie, wat en de reden.
- **Beheer** (`/beheer`): prijslijst met versie, geldig vanaf en bijgewerkt op, alle onderdelen met prijs ("geen prijs" bij kleur op maat), de modellen, de welzijnsregelset kiezen (staat in het logboek, geldt voor nieuwe ontwerpen, A21) en cijfers die eerlijk zeggen dat er geen nulmeting is.
- **Niet gedaan** (optioneel in het plan): de medewerkersassistent (`summarize_inquiry`, `draft_quote_text`) en een voorbeeld van de offertemail.
- **Bekeken** in headless Chrome op 1280 en 390 px (lokale build): de inbox, tegenhouden zonder reden (melding), tegenhouden met reden, korting met reden, goedkeuren, verzenden, de klantpagina ("Offerte OF-2026-0002", "Offerte klaar", € 849,66), beheer en het logboek. Geen fouten in de console, op 390 px geen horizontaal scrollen. Op een echte telefoon nog niet.
- Nieuwe aannames A19 tot en met A22 staan in `OPEN_QUESTIONS.md`.
- **Live** (13 december): commit `d806d0b`, run 49087120529 groen. Gecontroleerd met `curl`: de pagina, `index-CHtLnIE4.js` (gelijk aan de lokale build, met "Verzenden (demo)" en de klaargezette aanvragen erin) en `index-B97ueVWD.css` geven 200. De live site is niet in een browser doorgeklikt. Dat is gedaan op de lokale build.

## Wat af is (ronde 5, 13 december 2026)

201 toetsen, waarvan 18 nieuw (`src/pages/pages.test.tsx` en `src/toegankelijkheid.test.tsx`).

- **Testverslag** (`/testverslag`): G01, G02 en G03 met de handberekening naast de uitkomst van de prijsmotor, die in de browser van de bezoeker rekent. Daaronder alle 18 golden cases in een uitklapblok, de stand per acceptatiecriterium B1 tot en met B14 (getoetst, deels of niet gebouwd), de toegankelijkheid en een open plek voor de test met mensen. Het aantal toetsen staat in `TOETSEN` bovenin `TestverslagPage.tsx`: bijwerken als er toetsen bijkomen.
- **"Over dit project"**: nieuw blok "Wat kun je proberen?" per rol, en een link naar het testverslag. Er staat nog steeds dat er geen nulmeting is en niet met gebruikers getest is.
- **Toegankelijkheid**:
  - `axe-core` (dev-afhankelijkheid) draait in een toets op 14 pagina's (WCAG 2.1 A en AA en best practices, zonder kleurcontrast, want jsdom kan dat niet meten). Gevonden en opgelost: de demo-banner stond buiten een landmark (staat nu in de `header`) en de chat had `role="log"` op de `ol` (nu op een `div` eromheen).
  - Daarna axe-core met kleurcontrast in headless Chrome op dezelfde 14 pagina's, op 390 en 1280 px: kleurcontrast 0 fouten. Wel overal één fout: de `aria-label` van de logolink week af van de zichtbare tekst. Opgelost, daarna 0 fouten op alle 28 combinaties.
  - Tab nagelopen in de controleweergave en stap 1: eerst "Ga naar de inhoud", daarna alle knoppen en velden, met focusrand. Bekend: het nachthok verplaatsen kan alleen door te slepen.
  - Niet getest: een echte schermlezer, telefoon of muis.
- **Bekeken** in headless Chrome: het testverslag op 1280 en 390 px en "Over dit project" op 390 px. Geen horizontaal scrollen, geen fouten in de console.
- **Live** (13 december): commit `2636188`, run 49093640727 groen. Gecontroleerd met `curl`: de pagina, `index-qb2xD0hz.js` (gelijk aan de lokale build) en `index-DeKugcpc.css` geven 200. (De zin over beheer op een smal scherm in die commitboodschap hoort eigenlijk bij `d806d0b`.)

## Wat af is (ronde 6, voorbereid, 13 december 2026)

223 toetsen, waarvan 22 nieuw (`src/ai/gemini.test.ts` en `worker/src/index.test.ts`). Niets uitgerold naar Cloudflare. Zonder Worker-adres werkt de live site precies als eerst, met de demo-AI.

- **Worker** (`worker/src/index.ts`, `worker/wrangler.toml`): neemt alleen een gesprek aan (`{ contents }`, tekst en tool-berichten, geen bestanden, maximaal 40 berichten en 40.000 tekens), voegt zelf `SYSTEM_PROMPT` en de tools uit `src/ai/toolDefinitions.ts` toe en roept `generateContent` aan met de sleutel in de header `x-goog-api-key`. Alleen de eigen site mag (Origin, ook `http://freekvanrijn.nl` en localhost). Fouten van Google geeft hij niet door. Model `gemini-3.5-flash-lite`, instelbaar (zie OPEN_QUESTIONS).
- **Tools blijven in de browser.** Wil Gemini een tool, dan voert de browser die uit met de prijs- en regelmotor (`runTool`) en gaat de uitkomst als `functionResponse` met dezelfde `id` terug. Het antwoord van het model gaat ongewijzigd terug, met de `thoughtSignature` erin (volgens de documentatie van Google verplicht bij tools). Maximaal 5 rondes per antwoord.
- **Provider** (`src/ai/geminiProvider.ts`): `createGeminiProvider`, `withFallback` en `chooseProvider`. Elk antwoord gaat door `runChatTurn`, dus eerst afschermen en daarna de controle op getallen. Geeft de Worker een fout, na 20 seconden geen antwoord of blijft Gemini tools vragen, dan antwoordt de demo-AI en staat "AI-demo" bij dat bericht. Is er geen adres ingesteld bij het bouwen (`VITE_AI_WORKER_URL`), dan gebruikt de chat alleen de demo-AI.
- **Systeemprompt** versie `adviseur-nl-2`: twee regels erbij (een bedrag of maat alleen noemen met de tool in hetzelfde antwoord, en platte tekst zonder genummerde lijsten), omdat de controle anders veel antwoorden tegenhoudt.
- **Tooldefinities** staan nu in `src/ai/toolDefinitions.ts`, zonder import uit `src/core`, zodat de Worker ze kan gebruiken. Het profiel voor `suggest_configuration` heeft nu een volledig schema. `normalizeProfile` neemt alleen geldige waarden over.
- **Advies-pagina**: het label staat per bericht ("AI (Gemini)" of "AI-demo"), en de zin bovenaan zegt welke AI het is.
- **Uitrol**: de workflow geeft de repository-variabele `VITE_AI_WORKER_URL` door aan de build. Die is nog niet gezet.
- **Getest met een nep-Worker**: in de toetsen met een nagemaakte Worker (tools, `thoughtSignature` en `id` terug, verzonnen bedrag tegengehouden, geen e-mail of telefoon naar de Worker, terugval bij fout, wachttijd en te veel rondes) en voor de Worker met een nagemaakte Gemini (sleutel alleen in de header en nooit in een antwoord, andere herkomst geweigerd, rare berichten geweigerd, 429 en 502). Daarna in headless Chrome: de echte Worker-code gebundeld in een lokale server met alleen Gemini nagemaakt, de site gebouwd met dat adres. "4 kippen" gaf drie rondes (voorstel, prijs, tekst), het label "AI (Gemini)" en in tekst en kaart hetzelfde bedrag (€ 781,90). Met de Worker uit antwoordde de AI-demo. Met de echte Gemini is nog niet getest.
- Het testverslag heeft een kort blok "Gemini (nog niet live)". Nieuwe aanname A23.
- **Live** (13 december): commit `1168727`, run 49100961221 groen. Gecontroleerd met `curl`: de pagina, `index-Kf6sp5QB.js` en `index-DeKugcpc.css` geven 200. De live bundel bevat geen Worker-adres, dus de chat draait live op de demo-AI. Let op: de workflow geeft nu een lege `VITE_AI_WORKER_URL` mee, daardoor wijkt de hash af van een lokale `npm run build`. Met `VITE_AI_WORKER_URL= npm run build` is hij gelijk.

## Ronde 6 live met de echte Gemini (13 december 2026)

- Freek heeft de Worker uitgerold (`hok-studio-ai`, account-subdomein `freekvanrijn.workers.dev`) en de sleutel als geheim `GEMINI_API_KEY` gezet. Bij de eerste poging kreeg het geheim de sleutel als naam. Daarna is `GEMINI_API_KEY` goed gezet. Het verkeerd genoemde geheim stond bij de laatste controle nog in de lijst. Het doet niets, maar mag weg via het Cloudflare-dashboard, en de sleutel die als naam is gebruikt hoort in Google AI Studio ingetrokken te worden.
- Worker getest met `curl` en Origin `https://freekvanrijn.nl`: HTTP 200, antwoord van `gemini-3.5-flash-lite`. Het model bestaat dus.
- Repository-variabele `VITE_AI_WORKER_URL` gezet, uitgerold met run 49102640600 (groen). Pagina, `index-DtJ2n6jN.js` en `index-DeKugcpc.css` gaven 200, en het Worker-adres zit in de live bundel.
- Live getest in headless Chrome op 1280 px, twee berichten: "Ik heb 4 kippen en een kleine tuin. Wat raad je aan?" en "Mijn budget is ongeveer 800 euro en ze moeten er ook bij regen goed uit kunnen." Gemini gebruikte de tools en stelde het Starterhok voor (nachthok 1,5 × 0,9 m, ren 2 × 6 m). Tekst en kaart noemden hetzelfde bedrag, € 860,55. Drie keer het label "AI (Gemini)", geen "AI-demo". Tip uit de welzijnsregelset (zorgboeren.nl, staat in `regelsets.json`). Screenshot: `Periode 2/Skills Lab/Eindpresentatie - Hok-Studio/bewijs/ronde6-gemini-live-chat.png` (buiten de repo).
- Gezien in die test, nog te verbeteren in de systeemprompt: (1) het voorstel valt boven het budget van 800 euro maar Gemini zegt dat niet, (2) op "ook bij regen naar buiten" gaat Gemini niet in, (3) in het tweede antwoord stelt Gemini zich opnieuw voor. Een nieuwe prompt vraagt ook een nieuwe `npx wrangler deploy` in `worker/`, want de Worker voegt de systeemprompt zelf toe.
- Kleine fix: de zin onder een antwoord zei "alle 1 komen uit de prijs- of regelmotor". Nu "het getal komt" bij één getal en "alle N getallen komen" bij meer.
- Testverslag: het blok heet nu "Gemini (live sinds 13 december)", met deze test en de drie verbeterpunten.

## Systeemprompt versie 3 en 4 (13 december 2026)

226 toetsen, waarvan 3 nieuw (budget in `get_price`, ook via de nep-Worker).

- **Versie 3** (commit `b608f2e`): niet opnieuw voorstellen (de site toont het welkomstbericht, Gemini ziet dat niet), op elke wens ingaan en eerlijk zeggen als de Hok-Studio iets niet heeft (zoals een overdekte ren), en een budget meegeven aan `get_price`.
- **`get_price` met budget**: optioneel `budget_eur`. De tool geeft `binnen_budget` (totaal inclusief btw tegen het budget) en geeft het budget zelf bewust niet terug. Anders zou de controle op getallen dat bedrag als prijs doorlaten. Gemini mag het budget daarom ook niet als bedrag noemen ("boven je budget").
- **Versie 4**: in de eerste test met versie 3 zette Gemini zelf zwaar gaas in het ontwerp (€ 877,49, boven het budget). Regel erbij: alleen wensen en extra's die de klant zelf kiest.
- **Worker** twee keer uitgerold met `npx wrangler deploy` in `worker/` (wrangler 4.86.0, Node 20.20 werkte). Live nu versie `90c86162-118f-4c5f-ab48-f9b07c293dd2` met prompt versie 4.
- **Getest op de live site** in headless Chrome (puppeteer-core met de eigen Chrome, script buiten de repo), dezelfde twee berichten als de eerste test, één keer met versie 3 en drie keer met versie 4. Het verkeer naar de Worker is meegelezen, dus de tool-aanroepen zijn gezien.
  - Budget: 3 van 3 goed. Elke keer `get_price` met `budget_eur: 800`. Twee keer € 781,90 "binnen je budget", één keer € 877,49 "boven je budget".
  - Regen: 3 van 3 goed ("geen overdekte ren", medewerker aangeboden).
  - Voorstellen: 3 van 3 goed, geen groet of voorstelzin meer.
  - Geen console-fouten, geen tegengehouden antwoord, overal het label "AI (Gemini)".
- **Nog niet goed** (staat ook in het testverslag): 1 van de 3 keer zette Gemini met versie 4 toch zwaar gaas erbij. Bij "een kleine tuin" gaf Gemini zelf `available_w_mm: 3000` door (verzonnen, veranderde het ontwerp niet). Eén keer schreef Gemini "twaalf vierkante meter" in woorden, en de controle op getallen leest alleen cijfers.
- Screenshots (buiten de repo, in `Periode 2/Skills Lab/Eindpresentatie - Hok-Studio/bewijs/`): `ronde6-gemini-prompt3-live-chat.png` en `ronde6-gemini-prompt4-live-chat.png`. De oude `ronde6-gemini-live-chat.png` is de test van voor de wijziging.
- **Testverslag**: tabel voor en na, en de drie punten die nog niet goed zijn.

## Knop "Vraag de AI", prompt versie 5 en 6 (13 december 2026)

234 toetsen. Commits `83cfa4b`, `891278e` en `81db10f`, alle runs groen. Worker live: versie `168f339c-1b42-4f63-ab7a-5201d82a345d` met prompt `adviseur-nl-6`.

- **Knop "Vraag de AI"** in de kop van elke stap van de configurator. Hij zet het eigen ontwerp in het gesprek (`chat.session.config`) en opent Advies. Daar gaat één keer, automatisch, de vraag `Ik ben in de configurator bij stap N: Titel. Kijk je mee?` (`src/ai/configurator.ts`). Na verversen gaat hij niet opnieuw.
- **Nieuwe tool `get_configuration`**: het ontwerp met dezelfde labels als de samenvatting (`designRows`). Gemini leest daarmee het ontwerp. Prompt versie 5 zegt: geen nieuw voorstel, meldingen eerlijk noemen, prijs alleen met `get_price`.
- **Demo-AI**: vaste tip per stap, de meldingen en de prijs, zonder nieuw voorstel en zonder kaart.
- **Advies-pagina**: je bericht staat meteen in beeld met "De assistent denkt na...", in plaats van pas na het antwoord. De zin in de configurator zegt nu "uit het advies van de AI" (was "AI-demo", klopte niet meer met Gemini).
- **Live getest** in headless Chrome: Familiehok met 6 kippen bij stap 3, en Starterhok met 3 kippen bij stap 4. Gemini riep `get_configuration`, `validate_configuration` en `get_price` aan, maakte geen nieuw voorstel, noemde de blokkades eerlijk (nachthok te klein, te weinig nestkasten) en gaf dezelfde prijs als de configurator (€ 794,49 en € 608,29). Screenshot: `vraag-de-ai-stap3-live.png` in de bewijsmap.
- **Verzonnen maten** (`891278e`): Gemini maakte van "een kleine tuin" een tuin van 4 bij 3 meter en een ren van 12 m², en daardoor veranderde de prijs (€ 764,96 in plaats van € 781,90). `keepCustomerNumbers` in `geminiProvider.ts` neemt een aantal of maat alleen over als de klant dat getal zelf schreef (meter, cm of mm, of een product van twee getallen).
- **Getallen in woorden** (versie 6): Gemini schreef een keer de prijs voluit ("zeven honderd eenentachtig euro en negentig cent"), en de controle las alleen cijfers. De controle houdt nu tientallen, honderd, duizend en "komma" in woorden tegen. Twee tot en met twaalf in woorden blijft open. Promptregel 11: getallen altijd in cijfers.
- **Regressietest** met versie 5 (6 runs) en versie 6 (3 runs), dezelfde twee berichten. Budget, regen en voorstellen gingen goed in elke run die van Gemini kwam. Met versie 5 werd 2 van de 6 keer het tweede antwoord tegengehouden door de controle (welk getal is niet gezien, toen las het script de ruwe tekst nog niet mee). Met versie 6: 0 keer tegengehouden, geen getallen in woorden.

## Geen startpagina meer (13 december 2026, op verzoek van Freek)

- De opdracht is advies en samenstellen. De startpagina is weg (`StartPage.tsx` verwijderd), `/` gaat naar Advies en de rol Klant begint daar.
- Het menu van de klant heeft alleen Advies en Samenstellen. Testverslag en "Over dit project" staan alleen in de voettekst, voor alle rollen.
- "Naar de startpagina" op de offertepagina en de 404-pagina heet nu "Naar Advies".
- Commit `d16cc7d`, run 49132758743 groen. Live gecontroleerd: pagina, `index-B69cYzG2.js` en `index-BL0ObZrs.css` geven 200, en in headless Chrome gaat `#/` naar `#/advies` met menu "Advies, Samenstellen" en geen horizontaal scrollen op 390 px. 235 toetsen.

## Volgende sessie

Punt 1 tot en met 3 van de vorige lijst zijn af (commit `abc967c`, run 49121565668 groen, pagina, `index-BfxE2Xdn.js` en `index-CsVUrQAZ.css` gaven 200): Gemini mag 8 tool-rondes (toets voor 6 rondes erbij), het testverslag noemt de knop, de verzonnen maten en de getallen in woorden, en de README zegt dat de Worker live is. 235 toetsen.

1. De slotronde: portfolio `mindsetandgrowth` bijwerken en de "Stand van zaken" in de AGENTS.md van het vak.
2. Na de grens van 8 is nog niet live opnieuw getest. Doe dat bij de volgende chatwijziging, met het script uit de werkafspraken.

## Werkafspraken

- GitHub-account Freekvrijn. Zet `env -u GH_CONFIG_DIR` voor elke `gh`-opdracht en voor `git push`.
- Commits in deze repo gebruiken het noreply-adres van GitHub (lokale git-instelling van deze map).
- Dit is een los schoolproject. Raak niets van Banzu OS aan.
- Na elke ronde: `npm run check` groen, een gerichte commit met een Nederlandse boodschap, push naar `main`, de Actions-run groen, de live site gecontroleerd met `curl` (pagina, JS en CSS geven 200) en dit bestand bijgewerkt.
- Schrijfstijl: Nederlands, informeel, geen em-dash of en-dash. Verzin geen resultaten.
- Geen `Co-Authored-By: Claude`-regel of andere AI-vermelding onder commits (afspraak van Freek, 13 december 2026). De commits `b608f2e` tot en met `891278e` hebben die regel nog. Ze staan al op `main` en zijn niet herschreven.
- Live testen van de chat: `puppeteer-core` met de eigen Chrome, scripts in de scratchpad (niet in de repo). Lees het verkeer naar de Worker mee voor de tool-aanroepen en de ruwe tekst.
- Geen sleutel in de frontend, de repo of een chat.

## Live

- Site: https://freekvanrijn.nl/Kippenhok-studio/ (hoofdletter K). `freekvrijn.github.io/Kippenhok-studio/` stuurt daarheen door.
- http werkt ook en wordt niet automatisch doorgestuurd naar https. Dat is een instelling van het domein en valt buiten dit project.
- Pages-bron: GitHub Actions.

## Open acties voor Freek

- Bekijk de site op telefoon en laptop. Probeer stap 3 (het nachthok slepen) met een echte muis en met je vinger, en de medewerker: aanvraag openen, tegenhouden met een reden, goedkeuren en verzenden.
- Doe de test op papier met een groepsgenoot met de twee klaargezette aanvragen. Die is nog niet gedaan. Zet de uitkomst daarna op de pagina Testverslag (blok "Test met mensen", in `src/pages/TestverslagPage.tsx`).

### Gemini aanzetten (ronde 6, gedaan op 13 december)

Dit is gedaan. De stappen blijven staan voor als het opnieuw moet, bijvoorbeeld met een nieuwe sleutel. Doe dit zelf in je eigen terminal. Plak de sleutel nooit in een chat, een bestand of de repo.

1. Maak een gratis account op dash.cloudflare.com.
2. Maak een Gemini-sleutel in Google AI Studio, zonder betaalaccount. Kijk of `gemini-3.5-flash-lite` (in `worker/wrangler.toml`) nog in de modellijst staat. Zo niet, zet daar een ander stabiel model.
3. Ga naar de map van de Worker en log in (er opent een browser):
   `cd "<map van Kippenhok-studio>/worker"` en `npx wrangler login`
   Vraagt wrangler om een nieuwere Node, doe dan eerst `nvm install 22`.
4. Zet de Worker online: `npx wrangler deploy`. Kies bij de eerste keer een naam voor je workers.dev-adres. Onthoud het adres dat wrangler toont, bijvoorbeeld `https://hok-studio-ai.<jouw-naam>.workers.dev`.
5. Zet de sleutel als geheim: `npx wrangler secret put GEMINI_API_KEY` en plak de sleutel als wrangler erom vraagt. Hij staat dan alleen bij Cloudflare.
6. Probeer de Worker (vervang het adres):
   `curl -s -X POST -H "Origin: https://freekvanrijn.nl" -H "Content-Type: application/json" -d '{"contents":[{"role":"user","parts":[{"text":"Hoi"}]}]}' https://hok-studio-ai.<jouw-naam>.workers.dev`
   Je krijgt JSON terug met `content`. Bij `{"error": ...}` staat erin wat er mis is.
7. Zet het adres in de build, vanuit de map Kippenhok-studio:
   `env -u GH_CONFIG_DIR gh variable set VITE_AI_WORKER_URL --body "https://hok-studio-ai.<jouw-naam>.workers.dev"`
   en rol opnieuw uit: `env -u GH_CONFIG_DIR gh workflow run deploy.yml`. Het adres is geen geheim.
8. Open Advies op de live site. Bij de antwoorden staat dan "AI (Gemini)". Valt Gemini uit, dan staat er "AI-demo".
9. Terug naar alleen de demo-AI: `env -u GH_CONFIG_DIR gh variable delete VITE_AI_WORKER_URL` en opnieuw uitrollen.
