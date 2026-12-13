# Hok-Studio (schoolproject, demo)

> Schoolproject (Avans, minor AI Marketing- en Salesadviseur). Fictieve demo met testprijzen. Geen officiële site van Kippenhuis.nl.

Dit is een werkende demo bij onze eigen case voor AI Skills Lab en Mindset & Growth. De vraag: hoe kan AI helpen bij het adviseren, samenstellen en offreren van kippenhokken, zodat een klant zelf een hok samenstelt, meteen de prijs ziet en sneller een offerte krijgt? Een medewerker keurt elke prijs en offerte goed.

**Live:** https://freekvanrijn.nl/Kippenhok-studio/ (let op de hoofdletter K)

## Wat je moet weten

- Alle prijzen, modellen, onderdelen, aanvragen en klanten zijn verzonnen.
- Er is geen echte inlog. Je wisselt met een schakelaar tussen Klant, Medewerker en Beheerder.
- Er wordt geen e-mail verstuurd en je kunt niets bestellen.
- Alles wat je invult blijft in je eigen browser (localStorage). Met "Demo resetten" wis je het.
- De site staat op noindex, zodat hij niet in zoekmachines komt.
- Het logo en de kleuren zijn een neutrale plaatshouder. Er is niets overgenomen van Kippenhuis.nl.

De demo wordt in rondes gebouwd. Wat al af is en wat de volgende stap is, staat in [docs/STATUS.md](docs/STATUS.md).

## Lokaal draaien

Je hebt Node 20.19 of hoger nodig.

```bash
npm install
npm run dev
```

Open daarna het adres dat in de terminal staat. Het pad eindigt op `/Kippenhok-studio/`.

| Opdracht | Wat het doet |
| --- | --- |
| `npm run dev` | Start de site lokaal |
| `npm test` | Draait de toetsen (Vitest) |
| `npm run lint` | Controleert de code met ESLint |
| `npm run typecheck` | Controleert de typen |
| `npm run build` | Bouwt de site naar `dist/` |
| `npm run check` | Lint, typen, toetsen en build achter elkaar |

## Uitrol

Elke push naar `main` start de workflow [Toetsen en uitrol](.github/workflows/deploy.yml). Die draait lint, typecheck, toetsen en build. Is alles groen, dan zet hij de site op GitHub Pages.

## Mappen

| Map | Inhoud |
| --- | --- |
| `src/core` | Configuratieschema, regelmotor, prijsmotor en de plek van het nachthok (`placement.ts`). Puur TypeScript, met 18 golden cases. |
| `src/customer` | Schermen voor de klant: advies-chat, configurator, aanvraag en offertepagina. Er is geen startpagina, `/` gaat naar Advies |
| `src/backoffice` | Schermen voor medewerker en beheerder: inbox, controleweergave, logboek en beheer |
| `src/ai` | AI-laag: interface `LLMProvider`, de tools uit bijlage D, de demo-AI en de controle op getallen |
| `src/ui` | Gedeelde onderdelen en design tokens |
| `src/three` | 3D-studio met three.js, gebaseerd op het prototype van Jorn. Je bouwt stap voor stap: per stap is alleen het onderdeel van die stap te slepen. Rekenwerk in `opstelling.ts`, modellen in `bouw.ts`, de motor in `HokStudio.ts` |
| `src/app` | Rollen en opslag van de demo (Zustand, alles met het voorvoegsel `hokstudio:`), met de twee klaargezette aanvragen in `seeds.ts` |
| `worker` | Cloudflare Worker naar Gemini (ronde 6). Live sinds 13 december, uitrollen met `npx wrangler deploy` in deze map. De sleutel staat alleen als Worker-geheim. Stappen in `docs/STATUS.md` |
| `docs` | PRD, besluiten (ADR) en status |

## Docs

- [docs/STATUS.md](docs/STATUS.md): wat af is en wat de volgende stap is
- [docs/ADR/0001-statische-demo-op-github-pages.md](docs/ADR/0001-statische-demo-op-github-pages.md): waarom dit een statische demo is en wat later naar een server moet
- [OPEN_QUESTIONS.md](OPEN_QUESTIONS.md): aannames en open vragen
- [docs/PRD.md](docs/PRD.md): het volledige plan. Dit is een ongewijzigde kopie en beschrijft veel meer dan deze demo.
