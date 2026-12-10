# Status

Laatst bijgewerkt: 10 december 2026, na ronde 1.

Dit bestand is het startpunt voor een nieuwe sessie. Lees daarna `README.md`, `docs/ADR/0001-statische-demo-op-github-pages.md` en `OPEN_QUESTIONS.md`.

## Doel en deadline

Een werkende en eerlijke demo van de Hok-Studio, live op GitHub Pages, vóór dinsdag 15 december 2026 17.00 uur. Ronde 1 tot en met 5 moeten dan af zijn. Ronde 6 en 7 zijn extra.

## Rondes

| Ronde | Inhoud | Stand |
| --- | --- | --- |
| 1 | Fundering en uitrol | Af |
| 2 | Kern: configuratieschema, regelmotor, prijsmotor, minimaal 15 golden cases | Volgende stap |
| 3 | Klant: advies-chat met demo-AI, wizard met 2D-schets, live prijs, aanvraag, offertepagina | Nog niet begonnen |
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

## Volgende stap: ronde 2

Bouw `src/core`, puur TypeScript:

- Configuratieschema volgens bijlage G van de PRD.
- Demo-data uit bijlage E als JSON, met een prijslijst met versie. Alleen Starterhok en Familiehok.
- Prijsmotor in hele centen volgens hoofdstuk 9. Ontbreekt een prijs, dan stopt de motor, noemt hij het onderdeel en geeft hij geen totaal.
- Regelmotor volgens hoofdstuk 8, met regels als data: dierenwelzijn (twee voorbeeldregelsets) en techniek. Ernst: tip, waarschuwing, blokkade.
- Toetsen: unit, eigenschappen en minimaal 15 golden cases. Neem de voorbeeldberekening uit PRD 9.7 mee (64.977 cent).
- Voor leerdoel 1: één hokmodel, een basisopstelling en dezelfde opstelling met één extra optie, plus een geval met een ontbrekende prijs.
- Controleer de twee bronnen voor dierenwelzijn. Lukt dat niet, zet dan "bron nog niet gecontroleerd" bij de regelset.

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
