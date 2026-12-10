import { usePageTitle } from '../app/usePageTitle'
import { InOpbouw } from '../ui/InOpbouw'

export function TestverslagPage() {
  usePageTitle('Testverslag')

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold">Testverslag</h1>
        <p className="max-w-2xl text-muted">
          Op deze pagina komt te staan hoe de prijs is gecontroleerd: een berekening met de hand naast de uitkomst van
          de prijsregels.
        </p>
      </header>
      <InOpbouw>
        <p>De prijsregels en de geautomatiseerde toetsen staan in de code. Het verslag met de handberekening naast de uitkomst komt in ronde 5. Er zijn nog geen testresultaten met mensen.</p>
      </InOpbouw>
    </div>
  )
}
