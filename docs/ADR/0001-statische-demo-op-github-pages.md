# ADR 0001: Statische demo op GitHub Pages

- **Status:** besloten
- **Datum:** 10 december 2026
- **Besloten door:** Freek, op voorstel in de bouwsessie

## Waar het om gaat

De PRD beschrijft een volledig product met een database (Supabase), een inlog en een AI-sleutel aan de serverkant. Voor school is iets anders nodig: een werkende en eerlijke demo die vóór dinsdag 15 december 2026 17.00 uur live staat en die het bewijs levert voor twee leerdoelen.

De site draait op GitHub Pages. Pages kan alleen statische bestanden tonen. Er is dus geen server, geen database en geen plek voor geheime sleutels.

## Wat we doen

- **Techniek.** Vite, React, TypeScript en Tailwind. `base` is `/Kippenhok-studio/`. We gebruiken HashRouter, omdat Pages geen terugval kent voor SPA-routes. Een adres ziet er zo uit: `/Kippenhok-studio/#/over`.
- **Eén app, mappen als pakketten.** De mappen in `src` bootsen de pakketten uit bijlage J van de PRD na: `core`, `customer`, `backoffice`, `ai`, `ui` en `three`. `core` blijft puur TypeScript, zonder React. Zo kan die map later zonder ombouw naar een server.
- **Data.** De fictieve demo-data uit bijlage E staat als JSON in de repo. Aanvragen, offertes en het auditlog staan in localStorage van de bezoeker. De knop "Demo resetten" wist ze.
- **Rollen.** Een zichtbare schakelaar tussen Klant, Medewerker en Beheerder. Er is geen echte inlog en dat staat erbij.
- **Offerte.** Een printweergave met print-CSS in plaats van een pdf van de server. Er wordt geen e-mail verstuurd. De demo toont "verzonden (demo)" met een voorbeeld van de mail.
- **Naam en uiterlijk.** De demo heet "Hok-Studio" en heeft een neutraal thema met een plaatshouder-logo. Kippenhuis.nl staat alleen in de banner en op "Over dit project". In onze intake staat nog als open punt of de naam gebruikt mag worden.
- **Vindbaarheid.** Elke pagina heeft `noindex`. Een eigen `robots.txt` heeft geen zin, want die werkt alleen in de hoofdmap van het domein.

## AI

Alle AI loopt via één interface, `LLMProvider`. Er komen twee uitvoeringen.

1. **Demo-AI.** Vast en voorspelbaar, op basis van intenties en de voorbeeldgesprekken uit bijlage F en H. Deze is de basis en de terugval. De toetsen draaien hierop.
2. **Gemini.** Echte AI, op verzoek van Freek. De sleutel staat als geheim in een kleine tussenserver (Cloudflare Worker). De site praat met de Worker en de Worker praat met Gemini. Dit komt in ronde 6. Is de Worker niet bereikbaar of is de daglimiet bereikt, dan valt de chat terug op de demo-AI.

Voor beide geldt hetzelfde:

- De AI gebruikt alleen de tools uit bijlage D. Elk bedrag en elke maat komt uit de prijs- of regelmotor (R1).
- Een controle kijkt na elke AI-tekst of de getallen letterlijk uit een tool komen. Zo niet, dan wordt de tekst tegengehouden.
- Elke AI-tekst is herkenbaar als AI-tekst (R4).
- Er gaan geen persoonsgegevens naar een AI-dienst (R3).
- Er staat nooit een sleutel in de frontend, in de repo of in een chat.

De daglimiet en de controle op herkomst in de Worker zijn niet waterdicht. Iemand buiten een browser kan de herkomst namaken. Daarom gebruiken we een sleutel zonder betaalaccount. In het ergste geval is het gratis tegoed op en draait de chat op de demo-AI.

## Wat hier niet echt is

Dit is belangrijk om eerlijk over te zijn:

- De prijs wordt in de browser berekend. Een bezoeker kan die code en de opslag aanpassen.
- De regel "verzenden kan alleen na goedkeuring" zit in de code van de app en is getoetst. Zonder server is dat een afspraak in de code en geen beveiliging.
- De controle op getallen in AI-teksten draait in de browser. Dat laat zien hoe het werkt, maar houdt een kwaadwillende niet tegen.
- Het auditlog staat in localStorage en is dus te wissen.

## Wat later naar een server moet

| Onderdeel | Nu in de demo | Later |
| --- | --- | --- |
| Bron van waarheid voor de prijs | Prijsmotor in de browser, prijslijst als JSON | Dezelfde prijsmotor op de server, prijslijst in de database |
| AI-sleutel en AI-aanroepen | Demo-AI in de browser, Gemini via een Worker | Alle aanroepen via de eigen server, met logboek en kostenbewaking |
| Controle op getallen in AI-teksten | In de browser | Op de server, vóór de tekst naar de klant gaat |
| Opslag van aanvragen en offertes | localStorage per bezoeker | Database met rijbeveiliging |
| Inlog en rollen | Schakelaar zonder inlog | Echte inlog, rollen en tweestapsverificatie |
| Goedkeuren en verzenden | Regel in de app-code | Afgedwongen op de server, ook via de API |
| Auditlog | localStorage | Alleen toevoegen, niet te wijzigen |
| Offerte en e-mail | Printweergave en een voorbeeld van de mail | Pdf uit een snapshot en echte verzending |

## Wat we niet doen en waarom

- **Supabase en serverfuncties zoals in de PRD.** Te groot voor de deadline. De opzet met `core` als losse map houdt die weg wel open.
- **De sleutel in de frontend.** Iedereen kan die uit de JavaScript lezen.
- **Een eigen sleutel invullen in de browser.** Dan zien bezoekers zonder sleutel, zoals een docent, geen echte AI.
- **Alleen de demo-AI.** Dat was het eerste plan. Freek wil Gemini gebruiken.
