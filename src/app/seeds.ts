import { DEFAULT_WELFARE_SET, defaultConfiguration, priceConfiguration, validateConfiguration, type Configuration } from '../core'
import type { AuditEntry, Inquiry } from './studioStore'

/**
 * Twee klaargezette aanvragen voor de medewerker (leerdoel 2): één volledige en één zonder aantal kippen.
 * Alles is verzonnen. De e-mailadressen gebruiken example.com, een domein dat hiervoor bedoeld is.
 */

/** Hetzelfde ontwerp als golden case G06, zodat de prijs in de inbox te vergelijken is met de handberekening. */
function volledigOntwerp(): Configuration {
  const base = defaultConfiguration('DEMO-STARTER', 4, undefined, '2026-12-12T09:30:00Z')
  return {
    ...base,
    dimensions: { coop: { w: 1500, d: 900, h: 1000 }, run: { w: 3000, d: 4000 } },
    parts: { nest_boxes: 2, perches: 1 },
    delivery: { type: 'delivery', postal_area: 'AREA_B', mounting: true },
    meta: { source: 'seed', created_at: '2026-12-12T09:30:00Z' },
  }
}

function zonderAantalOntwerp(): Configuration {
  const base = defaultConfiguration('DEMO-FAMILIE', null, undefined, '2026-12-12T14:05:00Z')
  return { ...base, extras: ['DEMO-AUTO'], meta: { source: 'seed', created_at: '2026-12-12T14:05:00Z' } }
}

export const SEED_REFS = ['HS-2026-0001', 'HS-2026-0002'] as const

export function seedInquiries(welfareSet: string = DEFAULT_WELFARE_SET): Inquiry[] {
  const maak = (
    ref: string,
    config: Configuration,
    contact: Inquiry['contact'],
  ): Inquiry => ({
    ref,
    created_at: config.meta.created_at,
    source: 'seed',
    status: 'ontvangen',
    config,
    price: priceConfiguration(config),
    validation: validateConfiguration(config, { welfareSet }),
    welfare_set: welfareSet,
    contact,
    consent: { processing: true, contact: true, share_chat: false },
    chat: null,
  })
  return [
    maak(SEED_REFS[1], zonderAantalOntwerp(), {
      name: 'Kim Bakker',
      email: 'kim.bakker@example.com',
      phone: '',
      postcode: '5678 CD',
      note: 'We willen een ruim hok met een automatische deur. Hoeveel kippen weten we nog niet.',
    }),
    maak(SEED_REFS[0], volledigOntwerp(), {
      name: 'Noor Jansen',
      email: 'noor.jansen@example.com',
      phone: '',
      postcode: '1234 AB',
      note: 'Graag met montage. We krijgen vier kippen van de buren.',
    }),
  ]
}

export function seedAudit(inquiries: Inquiry[]): AuditEntry[] {
  return inquiries
    .map((i) => ({
      at: i.created_at,
      actor: 'klant' as const,
      action: 'aanvraag ingediend',
      ref: i.ref,
      detail: i.price.ok ? 'Met indicatieprijs. Klaargezet voor de demo.' : 'Zonder prijs. Klaargezet voor de demo.',
    }))
    .sort((a, b) => a.at.localeCompare(b.at))
}

/** Zet de klaargezette aanvragen erbij als ze er nog niet zijn. Zo staan ze er ook in een browser van vóór ronde 4. */
export function withSeeds<T extends { inquiries: Inquiry[]; audit: AuditEntry[]; welfareSet: string }>(state: T): T {
  if (state.inquiries.some((i) => i.source === 'seed')) return state
  const seeds = seedInquiries(state.welfareSet)
  return { ...state, inquiries: [...state.inquiries, ...seeds], audit: [...seedAudit(seeds), ...state.audit] }
}
