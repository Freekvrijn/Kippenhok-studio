# Open vragen en aannames

Alles met `ASSUMPTION` is een keuze die we zelf hebben gemaakt omdat de echte informatie ontbreekt. Controleer die punten voordat je ze als waar gebruikt.

## Aannames in de demo

| Nr | ASSUMPTION | Waarom | Wat nodig is om het echt te maken |
| --- | --- | --- | --- |
| A1 | `ASSUMPTION` Alle prijzen, modellen en onderdelen komen uit de fictieve demo-data in bijlage E van de PRD. | Er is geen echte prijslijst. | Een export van onderdelen en prijsregels. |
| A2 | `ASSUMPTION` De demo heeft twee modellen: Starterhok en Familiehok. Het verplaatsbare rennetje doet niet mee. | De eerste proef blijft klein. | Besluit welke modellen in een echte proef komen. |
| A3 | `ASSUMPTION` De regels voor dierenwelzijn zijn twee voorbeeldregelsets (PRD 8.4). Standaard is de set met 3 m² ren per kip actief. De getallen zijn op 10 december 2026 nagelezen in de twee bronnen (zie `src/core/data/regelsets.json`). | Er is nog geen bron gekozen. | Besluit welke bron we volgen. Dat hoort een mens te beslissen. |
| A4 | `ASSUMPTION` Minimaal 15 golden cases voor de prijs. De PRD vraagt er 30, afgesproken met een medewerker. | Omvang van de schoolopdracht. | 30 cases met prijzen die een medewerker heeft nagerekend. |
| A5 | `ASSUMPTION` De demo heet "Hok-Studio" en gebruikt een neutraal thema met een plaatshouder-logo. | Er is geen huisstijl aangeleverd en geen toestemming voor de naam. | Huisstijlbestanden en toestemming. |
| A6 | `ASSUMPTION` Btw is 21 procent en prijzen voor klanten zijn inclusief btw. | Standaard uit de PRD (9.3 en FR-402). | Bevestiging van de btw-instellingen. |
| A7 | `ASSUMPTION` De kleuren naturel, mosgroen en antraciet hebben geen meerprijs. "Kleur op maat" staat bewust zonder prijs in de testprijslijst. | Zo is te zien wat er gebeurt als een prijs ontbreekt (leerdoel 1). | Echte kleuren en prijzen. |
| A8 | `ASSUMPTION` Een ontwerp bevat aantallen (nestkasten, zitstokken) en geen posities van de inrichting. De plek van het nachthok (naast of in de ren, welke kant, hoe ver verschoven) hoort wel bij het ontwerp (`placement`) en gaat mee met de aanvraag. Prijs en regels kijken daar niet naar. Waar je in de 3D-studio een nestkast of zitstok neerzet (`layout`), is alleen voor de weergave en gaat niet mee met de aanvraag. | De prijs hangt af van aantallen en maten, niet van de plek. | Een planner met posities die meetellen, zoals in PRD 7.2. |
| A9 | `ASSUMPTION` Bouwregels: panelen volgen uit de omtrek van het nachthok (eerst 120 cm, de rest 60 cm), de vloer uit het oppervlak en het gaas uit de omtrek van de ren. | Bijlage E noemt wel onderdelen maar geen bouwregels. | De echte bouwregels per model. |
| A10 | `ASSUMPTION` Standaardmaten: Starterhok 1,2 × 0,8 × 0,9 m, Familiehok 1,8 × 1,0 × 1,2 m. Wijkt het nachthok daarvan af, dan komt er een maatwerktoeslag van € 35,00 bij. Stappen van 10 cm. | Bijlage E geeft alleen de kleinste en grootste maat. Het bedrag komt uit het voorbeeld in PRD 9.7. | Echte standaardmaten en de echte regel voor maatwerk. |
| A11 | `ASSUMPTION` De ren is 1 tot 4 m breed en 1 tot 6 m diep, in stappen van 50 cm. | Bijlage E noemt geen maten voor de ren. | Echte maten. |
| A12 | `ASSUMPTION` Te weinig ruimte per kip is een blokkade. De klant mag wel aanvragen, maar een medewerker moet beslissen (R5 en acceptatiecriterium B5). Te weinig nestkasten of zitstok is een waarschuwing. | De PRD noemt beide niveaus. | Besluit per regel hoe zwaar die weegt. |
| A13 | `ASSUMPTION` Weet de klant in de chat de bezorging nog niet, dan rekent het voorstel met bezorging in regio A. De klant ziet dat en kan het aanpassen. | Zonder regio geeft de prijsmotor geen totaal. | Echte bezorggebieden op basis van de postcode. |
| A14 | `ASSUMPTION` Plattegrond, buitenmaat, 3D-studio en chat rekenen met dezelfde plek van het nachthok. Zonder plek (bijvoorbeeld een voorstel uit de chat) staat het nachthok links naast de ren, achterkanten gelijk. Het nachthok draait mee, zodat de kipdeur altijd naar de ren wijst: rechts is het gespiegeld, achter en voor staat het een kwartslag gedraaid. Of het geheel in de tuin past, rekent de chat met die buitenmaat (ook gedraaid). | Er is geen tuinplanner (PRD FR-211) en geen opgave van welke opstellingen echt kunnen. | De echte opstellingen per model en de plek van de kipdeur. |
| A15 | `ASSUMPTION` De kennisbank van de chat bestaat alleen uit de regelsets met hun nagelezen bron. | Er is nog geen kennisbank met teksten van het bedrijf. | Teksten over welzijn, bouw en onderhoud met bron en datum. |
| A16 | `ASSUMPTION` De chat schermt e-mail, telefoon en postcode af voordat een bericht naar de AI gaat. Namen herkent hij niet. Daarom vraagt de chat er ook niet om. | Eenvoudige eerste versie van R3. | Een betere herkenning, of namen alleen via het formulier. |
| A17 | `ASSUMPTION` In de 3D-studio staat het nachthok op pootjes van 30 cm, met een zadeldak, een werkdeur in de voorkant en een loopplank van de kipdeur naar de ren. De hoogte uit stap 2 is de hoogte van de wanden. De ren is even hoog als de bovenkant van die wanden. Staat het nachthok in de ren, dan is de ren 10 cm hoger dan de nok van het dak. Pootjes, loopplank en werkdeur staan niet als los onderdeel in de prijslijst. We gaan ervan uit dat ze bij het model horen. | De configuratie kent geen hoogte voor de ren en geen bouwtekening. De vorm komt uit het prototype van Jorn. | Echte bouwtekeningen per model en de vraag of pootjes en loopplank apart geprijsd worden. |
| A18 | `ASSUMPTION` Het nachthok mag in de ren als het past en er voor de kipdeur nog 60 cm vrij is voor de loopplank. De regels voor dierenwelzijn rekenen ook dan met het hele oppervlak van de ren, omdat het nachthok op pootjes staat. De plek gaat in stappen van 10 cm. | Er is geen bouwregel voor een nachthok in de ren. De 60 cm is de lengte van de loopplank in de 3D-studio (A17). | Navragen of een nachthok in de ren kan, en in de gekozen bron voor dierenwelzijn nakijken of de grond onder het nachthok meetelt. |
| A19 | `ASSUMPTION` Een verzonden offerte is 30 dagen geldig. | De PRD noemt een geldigheidsdatum (FR-1104) maar geen termijn. | De echte termijn uit de voorwaarden. |
| A20 | `ASSUMPTION` Opent een medewerker een aanvraag, dan maakt het systeem meteen een concept-offerte uit het ontwerp en de prijsmotor. De klant ziet dan "In behandeling". Een tegengehouden offerte blijft voor de klant op "In behandeling" staan, zonder de reden. Een tegengehouden offerte kan in de demo niet terug naar concept: daarvoor is "Demo resetten". | Zo blijft het scherm kort. In het echt neemt de medewerker contact op met de klant. | Afspraken over wat de klant ziet en hoe een aanvraag na navragen verder gaat. |
| A21 | `ASSUMPTION` Een aanvraag houdt de regelcontrole van het moment van aanvragen. Kiest de beheerder een andere welzijnsregelset, dan geldt die voor nieuwe ontwerpen en aanvragen. | Net als bij de prijs (B6): wat de klant zag, verandert niet achteraf. | Besluit of een medewerker oude aanvragen opnieuw moet laten controleren. |
| A22 | `ASSUMPTION` Een korting of toeslag is een aparte regel met een reden. De klant ziet de regel, maar niet de reden. Een prijs uit de prijslijst zelf veranderen kan alleen zo, met een aparte regel. Alleen een onderdeel zonder prijs krijgt een handmatige prijs. | PRD 9.4: aanpassingen altijd als aparte regel. De reden is een interne notitie. | Afspraken over welke kortingen een medewerker mag geven en wat er op de offerte staat. |
| A23 | `ASSUMPTION` De Worker laat alleen de eigen site toe (Origin) en heeft geen eigen daglimiet. De grens is de limiet van de gratis Gemini-sleutel. Is die op, of geeft de Worker een fout of na 20 seconden geen antwoord, dan antwoordt de AI-demo en staat "AI-demo" bij het bericht. Het welkomstbericht is ook bij Gemini een vaste tekst. | Geen extra opslag (KV) nodig, dus minder stappen voor Freek. | Een daglimiet in de Worker als de site druk bezocht wordt. |

## Nog uitzoeken (uit de intake en de praatplaat)

- Hoeveel aanvragen komen er per week binnen en via welk kanaal?
- Hoe lang duurt een reactie nu? Zonder die nulmeting kunnen we geen verbetering laten zien.
- Welke gegevens mogen we gebruiken (AVG)?
- Welke onderdelen, opties en prijsregels zijn er in het echt voor maatwerk?
- Welke bron volgen we voor dierenwelzijn?
- Mag de naam Kippenhuis.nl in het project staan?

## Huisstijl die nog ontbreekt

Logo, kleuren, lettertypen, beeldmateriaal en tone of voice. Tot die er zijn staat alles op design tokens in `src/ui/tokens.css`.

## Gemini (ronde 6)

- De Worker staat klaar in `worker/`, maar is nog niet uitgerold. Er is een Cloudflare-account nodig. Freek zet de sleutel daar zelf als geheim. De stappen staan in `docs/STATUS.md`.
- Welke voorwaarden gelden voor de sleutel? Bij een gratis sleutel kan Google invoer gebruiken om producten te verbeteren. Controleer dit. De demo stuurt in elk geval geen e-mail, telefoon of postcode mee, en geen naam uit het formulier.
- Model: `gemini-3.5-flash-lite`, instelbaar in `worker/wrangler.toml`. Gekozen op 13 december 2026 uit de modellijst van Google (stabiel, aangeraden voor nieuwe projecten). Controleer bij het uitrollen of het nog in de lijst staat en of het bij de gratis sleutel hoort.

## Testen met mensen

- De test op papier met een groepsgenoot (twee fictieve aanvragen, één zonder aantal kippen) doet Freek zelf. Die is nog niet gedaan. Op de pagina "Testverslag" komt een open plek voor de uitkomst.
