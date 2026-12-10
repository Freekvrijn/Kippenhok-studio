# Open vragen en aannames

Alles met `ASSUMPTION` is een keuze die we zelf hebben gemaakt omdat de echte informatie ontbreekt. Controleer die punten voordat je ze als waar gebruikt.

## Aannames in de demo

| Nr | ASSUMPTION | Waarom | Wat nodig is om het echt te maken |
| --- | --- | --- | --- |
| A1 | `ASSUMPTION` Alle prijzen, modellen en onderdelen komen uit de fictieve demo-data in bijlage E van de PRD. | Er is geen echte prijslijst. | Een export van onderdelen en prijsregels. |
| A2 | `ASSUMPTION` De demo heeft twee modellen: Starterhok en Familiehok. Het verplaatsbare rennetje doet niet mee. | De eerste proef blijft klein. | Besluit welke modellen in een echte proef komen. |
| A3 | `ASSUMPTION` De regels voor dierenwelzijn zijn de voorbeeldregelsets uit PRD 8.4. De bronnen zijn nog niet gecontroleerd. | Er is nog geen bron gekozen. | Een gekozen bron met een controle van de getallen. |
| A4 | `ASSUMPTION` Minimaal 15 golden cases voor de prijs. De PRD vraagt er 30, afgesproken met een medewerker. | Omvang van de schoolopdracht. | 30 cases met prijzen die een medewerker heeft nagerekend. |
| A5 | `ASSUMPTION` De demo heet "Hok-Studio" en gebruikt een neutraal thema met een plaatshouder-logo. | Er is geen huisstijl aangeleverd en geen toestemming voor de naam. | Huisstijlbestanden en toestemming. |
| A6 | `ASSUMPTION` Btw is 21 procent en prijzen voor klanten zijn inclusief btw. | Standaard uit de PRD (9.3 en FR-402). | Bevestiging van de btw-instellingen. |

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

- Er is een Cloudflare-account nodig voor de Worker. Freek zet de sleutel daar zelf als geheim.
- Welke voorwaarden gelden voor de sleutel? Bij een gratis sleutel kan Google invoer gebruiken om producten te verbeteren. Controleer dit. De demo stuurt in elk geval geen persoonsgegevens mee.
- Welk model gebruiken we? Dat kiezen we bij de bouw uit de actuele documentatie van Google en het blijft instelbaar.

## Testen met mensen

- De test op papier met een groepsgenoot (twee fictieve aanvragen, één zonder aantal kippen) doet Freek zelf. Die is nog niet gedaan. Op de pagina "Testverslag" komt een open plek voor de uitkomst.
