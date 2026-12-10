import { usePageTitle } from '../app/usePageTitle'
import { InOpbouw } from '../ui/InOpbouw'

export function BeheerPage() {
  usePageTitle('Catalogus en prijzen')

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <p className="eyebrow">Beheerder</p>
        <h1 className="text-3xl font-bold">Catalogus en prijzen</h1>
        <p className="max-w-2xl text-muted">
          Hier bekijk je de onderdelen, de prijslijst met versie en de cijfers. Alle prijzen in deze demo zijn
          testprijzen.
        </p>
      </header>
      <InOpbouw>
        <p>
          De catalogus, de prijslijst en het dashboard komen in een volgende ronde. Er is nog geen nulmeting gedaan, dus
          er zijn ook nog geen cijfers om te laten zien.
        </p>
      </InOpbouw>
    </div>
  )
}
