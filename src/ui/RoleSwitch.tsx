import { useNavigate } from 'react-router-dom'
import { useDemoStore } from '../app/demoStore'
import { ROLES } from '../app/roles'

/**
 * Demo-schakelaar tussen de rollen. Er is geen echte inlog.
 * Kiezen van een rol brengt je naar de startpagina van die rol. De rol zelf volgt uit het adres (zie Layout).
 */
export function RoleSwitch() {
  const role = useDemoStore((s) => s.role)
  const navigate = useNavigate()

  return (
    <fieldset className="no-print min-w-0">
      <legend className="mb-1 text-xs text-muted">
        <span className="font-semibold text-ink">Demo-rol</span> (geen echte inlog)
      </legend>
      <div className="inline-flex rounded-control border border-line bg-surface p-0.5">
        {ROLES.map((r) => (
          <label key={r.id} className="cursor-pointer" title={r.uitleg}>
            <input
              type="radio"
              name="demo-rol"
              value={r.id}
              checked={role === r.id}
              onChange={() => navigate(r.home)}
              className="peer sr-only"
            />
            <span className="block rounded-[0.375rem] px-3 py-2 text-sm font-semibold text-ink peer-checked:bg-accent peer-checked:text-on-accent peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus">
              {r.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
