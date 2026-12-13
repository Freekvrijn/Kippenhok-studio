import type { Quote } from '../app/studioStore'

export type StaffStatus = 'nieuw' | Quote['status']

const STATUS: Record<StaffStatus, { label: string; className: string }> = {
  nieuw: { label: 'Nieuw', className: 'border-accent bg-accent-soft text-accent-strong' },
  concept: { label: 'Concept', className: 'border-line bg-paper text-ink' },
  goedgekeurd: { label: 'Goedgekeurd', className: 'border-ok bg-ok-soft text-ok' },
  tegengehouden: { label: 'Tegengehouden', className: 'border-block bg-block-soft text-block' },
  verzonden: { label: 'Verzonden', className: 'border-ok bg-ok text-on-accent' },
}

export function staffStatus(quote: Quote | undefined): StaffStatus {
  return quote ? quote.status : 'nieuw'
}

export function statusLabel(status: StaffStatus): string {
  return STATUS[status].label
}

/** Status van een aanvraag voor de medewerker. Een woord, geen kleur alleen. */
export function StatusLabel({ quote }: { quote: Quote | undefined }) {
  const status = STATUS[staffStatus(quote)]
  return (
    <span className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-semibold ${status.className}`}>
      {status.label}
    </span>
  )
}
