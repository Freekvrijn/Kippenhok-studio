import { Link } from 'react-router-dom'
import { usePageTitle } from '../app/usePageTitle'

export function NietGevondenPage() {
  usePageTitle('Pagina niet gevonden')

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold">Deze pagina bestaat niet</h1>
      <p className="text-muted">Het adres klopt niet, of de pagina is nog niet gebouwd.</p>
      <Link to="/" className="btn btn-primary">
        Naar de startpagina
      </Link>
    </div>
  )
}
