import type { Fix, Severity, ValidationResult } from '../core'
import { RULE_LABELS, countLabel } from './labels'

const STYLE: Record<Severity, { label: string; icon: string; box: string; text: string }> = {
  blocking: { label: 'Blokkade', icon: '✕', box: 'border-block bg-block-soft', text: 'text-block' },
  warning: { label: 'Waarschuwing', icon: '!', box: 'border-warn bg-warn-soft', text: 'text-warn' },
  tip: { label: 'Tip', icon: 'i', box: 'border-tip bg-tip-soft', text: 'text-tip' },
}

/** "1 blokkade, 2 waarschuwingen en 1 tip". Ook voor de schermlezer. */
export function meldingenSamenvatting(v: ValidationResult): string {
  const parts = [
    v.blocking > 0 ? countLabel(v.blocking, 'blokkade', 'blokkades') : null,
    v.warnings > 0 ? countLabel(v.warnings, 'waarschuwing', 'waarschuwingen') : null,
    v.tips > 0 ? countLabel(v.tips, 'tip', 'tips') : null,
  ].filter(Boolean) as string[]
  if (parts.length === 0) return 'geen meldingen'
  if (parts.length === 1) return parts[0]!
  return `${parts.slice(0, -1).join(', ')} en ${parts.at(-1)}`
}

/**
 * Meldingen uit de regelmotor in drie niveaus (FR-214), met bron en herstelvoorstel (FR-215).
 * Kleur is nooit het enige signaal: elk niveau heeft ook een woord en een teken.
 */
export function Meldingen({
  validation,
  onFix,
  hint = true,
}: {
  validation: ValidationResult
  onFix?: (fix: Fix) => void
  /** De zin voor de klant onder een blokkade. De medewerker heeft die niet nodig. */
  hint?: boolean
}) {
  const { results, unchecked } = validation
  const uncheckedReasons = [...new Set(unchecked.map((u) => u.reason))]

  return (
    <section aria-labelledby="meldingen-titel" className="card space-y-3">
      <h2 id="meldingen-titel" className="eyebrow">
        Meldingen: {meldingenSamenvatting(validation)}
      </h2>

      {results.length === 0 && unchecked.length === 0 ? (
        <p className="text-sm text-ok">Het ontwerp past bij de actieve regels.</p>
      ) : null}

      <ul className="space-y-2">
        {results.map((r) => {
          const style = STYLE[r.severity]
          return (
            <li key={`${r.set_id}-${r.rule_id}`} className={`rounded-control border-l-4 p-3 text-sm ${style.box}`}>
              <p className={`font-bold ${style.text}`}>
                <span aria-hidden="true" className="mr-1.5 inline-block w-4 text-center">
                  {style.icon}
                </span>
                {style.label}
              </p>
              <p className="mt-1">{r.message}</p>
              <p className="mt-1 text-xs text-muted">
                Bron: {r.source}
                {r.source_checked ? '' : ' (niet nagelezen)'}
              </p>
              {onFix && r.fix_suggestions.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-2">
                  {r.fix_suggestions.map((fix) => (
                    <button key={fix.label} type="button" className="btn min-h-9 py-1 text-xs" onClick={() => onFix(fix)}>
                      {fix.label}
                    </button>
                  ))}
                </div>
              ) : null}
            </li>
          )
        })}
      </ul>

      {unchecked.length > 0 ? (
        <div className="rounded-control border border-dashed border-line p-3 text-sm">
          <p className="font-bold">Niet gecontroleerd</p>
          <p className="mt-1">
            {uncheckedReasons.join(' ')} Deze regels zijn daarom niet nagekeken:{' '}
            {[...new Set(unchecked.map((u) => RULE_LABELS[u.rule_id] ?? u.rule_id))].join(', ').toLowerCase()}.
          </p>
        </div>
      ) : null}

      {hint && validation.blocking > 0 ? (
        <p className="text-xs text-muted">
          Bij een blokkade kun je toch een offerte aanvragen. Een medewerker kijkt ernaar en beslist.
        </p>
      ) : null}
    </section>
  )
}
