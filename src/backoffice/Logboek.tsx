import { Link } from 'react-router-dom'
import { useStudioStore, type AuditEntry } from '../app/studioStore'
import { usePageTitle } from '../app/usePageTitle'
import { formatDateTime } from '../ui/labels'

const ACTOR: Record<AuditEntry['actor'], string> = {
  klant: 'Klant',
  medewerker: 'Medewerker',
  beheerder: 'Beheerder',
  systeem: 'Systeem',
  ai: 'AI',
}

const hoofdletter = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/** Regels uit het auditlog: wie, wat, wanneer en waarom (FR-1803). */
export function AuditList({ entries, showRef = false }: { entries: AuditEntry[]; showRef?: boolean }) {
  if (entries.length === 0) return <p className="text-sm text-muted">Nog niets gebeurd.</p>
  return (
    <ol className="space-y-3 text-sm">
      {entries.map((e, i) => (
        <li key={`${e.at}-${i}`} className="border-l-2 border-line pl-3">
          <p className="text-xs text-muted">
            {formatDateTime(e.at)} · {ACTOR[e.actor]}
            {showRef && e.ref ? (
              <>
                {' · '}
                <Link to={`/medewerker/aanvraag/${e.ref}`}>{e.ref}</Link>
              </>
            ) : null}
          </p>
          <p className="font-semibold">{hoofdletter(e.action)}</p>
          {e.detail ? <p>{e.detail}</p> : null}
        </li>
      ))}
    </ol>
  )
}

export function LogboekPage() {
  usePageTitle('Logboek')
  const audit = useStudioStore((s) => s.audit)

  return (
    <div className="max-w-3xl space-y-6">
      <header className="space-y-2">
        <p className="eyebrow">Medewerker</p>
        <h1 className="text-3xl font-bold">Logboek</h1>
      </header>
      <AuditList entries={[...audit].reverse()} showRef />
    </div>
  )
}
