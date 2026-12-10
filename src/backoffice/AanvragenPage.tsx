import { usePageTitle } from '../app/usePageTitle'
import { InOpbouw } from '../ui/InOpbouw'

export function AanvragenPage() {
  usePageTitle('Aanvragen')

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <p className="eyebrow">Medewerker</p>
        <h1 className="text-3xl font-bold">Aanvragen</h1>
        <p className="max-w-2xl text-muted">
          Hier controleert een medewerker elke aanvraag en concept-offerte. Zonder goedkeuring gaat er niets naar de
          klant.
        </p>
      </header>
      <InOpbouw>
        <p>
          De inbox en de controleweergave komen in een volgende ronde. Daar zie je straks de klantvraag, de gekozen
          onderdelen, de prijsopbouw en de meldingen bij elkaar.
        </p>
      </InOpbouw>
    </div>
  )
}
