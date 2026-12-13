import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { emptySession, type ChatMessage, type ChatSession } from '../ai'
import {
  DEFAULT_WELFARE_SET,
  catalog,
  formatEuro,
  priceConfiguration,
  ruleSets,
  validateConfiguration,
  type Adjustment,
  type Configuration,
  type PriceOptions,
  type PriceResult,
  type ValidationResult,
} from '../core'
import type { Opstelling } from '../three/opstelling'
import { seedAudit, seedInquiries, withSeeds } from './seeds'
import { STORAGE_PREFIX } from './storage'

export type InquiryStatus = 'ontvangen' | 'in_behandeling' | 'offerte_klaar' | 'geaccepteerd' | 'verlopen'

/** Verzonnen contactgegevens uit het formulier. De demo vraagt uitdrukkelijk om geen echte gegevens. */
export interface ContactDetails {
  name: string
  email: string
  phone: string
  postcode: string
  note: string
}

export interface Inquiry {
  ref: string
  created_at: string
  source: 'configurator' | 'chat' | 'voorbeeld' | 'seed'
  status: InquiryStatus
  config: Configuration
  /** De prijs op het moment van aanvragen. Een nieuwe prijslijst verandert deze niet (B6). */
  price: PriceResult
  /** De regelcontrole op het moment van aanvragen. Blokkades gaan mee naar de medewerker (B5). */
  validation: ValidationResult
  welfare_set: string
  contact: ContactDetails
  consent: { processing: boolean; contact: boolean; share_chat: boolean }
  /** Alleen als de klant toestemming gaf. Al afgeschermd voor persoonsgegevens. */
  chat: { role: 'user' | 'assistant'; text: string }[] | null
}

/** Offerte die een medewerker maakt: eerst een concept, dan goedgekeurd of tegengehouden, en pas daarna verzonden (B3). */
export type QuoteStatus = 'concept' | 'goedgekeurd' | 'tegengehouden' | 'verzonden'

export interface Quote {
  ref: string
  inquiry_ref: string
  status: QuoteStatus
  created_at: string
  /** Aanpassingen van de medewerker, altijd met reden (B4). Gaan als aparte regel door de prijsmotor. */
  options: PriceOptions
  /** Uitkomst van de prijsmotor voor het ontwerp met de aanpassingen. Na verzenden verandert deze niet meer (B6). */
  price: PriceResult
  approved_by: string | null
  approved_at: string | null
  /** Waarom de medewerker toch goedkeurde terwijl er een blokkade was (B5). */
  exception_reason: string | null
  hold_reason: string | null
  sent_at: string | null
  valid_until: string | null
}

/** Uitkomst van een actie van de medewerker. Bij een weigering staat erbij waarom. */
export type ActionResult = { ok: true } | { ok: false; error: string }

/** Er is geen echte inlog. Elke handeling van de medewerker staat op deze naam. */
export const STAFF_NAME = 'Medewerker (demo)'

/** ASSUMPTION A19: een verzonden offerte is 30 dagen geldig. */
export const QUOTE_VALID_DAYS = 30

export interface AuditEntry {
  at: string
  actor: 'klant' | 'medewerker' | 'beheerder' | 'systeem' | 'ai'
  action: string
  ref: string | null
  detail: string
}

export type DesignSource = 'chat' | 'configurator' | 'voorbeeld'

export interface StudioData {
  design: Configuration | null
  designSource: DesignSource | null
  /** Waar onderdelen in de 3D-studio staan. Alleen voor de weergave: telt niet mee voor prijs of regels. */
  layout: Opstelling
  welfareSet: string
  inquiries: Inquiry[]
  quotes: Quote[]
  audit: AuditEntry[]
  chat: { messages: ChatMessage[]; session: ChatSession }
  /** Teller voor referentienummers. */
  lastRef: number
  /** Teller voor offertenummers. */
  lastQuote: number
}

/** Eén stap terug of vooruit: ontwerp en opstelling samen. */
export interface Momentopname {
  design: Configuration | null
  designSource: DesignSource | null
  layout: Opstelling
}

/** Geschiedenis voor ongedaan maken en opnieuw doen (Jorn). Wordt niet bewaard in localStorage. */
export interface Geschiedenis {
  past: Momentopname[]
  future: Momentopname[]
}

const MAX_GESCHIEDENIS = 50

interface StudioActions {
  history: Geschiedenis
  /** Zonder `layout` blijft de opstelling zoals hij is. */
  setDesign: (config: Configuration, source: DesignSource, layout?: Opstelling) => void
  clearDesign: () => void
  undo: () => void
  redo: () => void
  submitInquiry: (input: {
    contact: ContactDetails
    consent: Inquiry['consent']
    now?: string
  }) => Inquiry
  setChat: (messages: ChatMessage[], session: ChatSession) => void
  resetChat: () => void
  log: (entry: Omit<AuditEntry, 'at'> & { at?: string }) => void
  /** Een medewerker opent de aanvraag: er komt een concept-offerte en de aanvraag gaat naar "in behandeling". */
  startReview: (inquiryRef: string, now?: string) => Quote | null
  addAdjustment: (quoteRef: string, adjustment: Adjustment, now?: string) => ActionResult
  setManualPrice: (quoteRef: string, sku: string, unitCents: number, reason: string, now?: string) => ActionResult
  approveQuote: (quoteRef: string, reason?: string, now?: string) => ActionResult
  holdQuote: (quoteRef: string, reason: string, now?: string) => ActionResult
  sendQuote: (quoteRef: string, now?: string) => ActionResult
  setWelfareSet: (id: string, now?: string) => ActionResult
}

export function initialStudio(): StudioData {
  const seeds = seedInquiries(DEFAULT_WELFARE_SET)
  return {
    design: null,
    designSource: null,
    layout: {},
    welfareSet: DEFAULT_WELFARE_SET,
    inquiries: seeds,
    quotes: [],
    audit: seedAudit(seeds),
    chat: { messages: [], session: emptySession() },
    lastRef: 1000,
    lastQuote: 0,
  }
}

const hasText = (text: string | undefined): text is string => typeof text === 'string' && text.trim().length > 0

const totalText = (price: PriceResult) => (price.ok ? formatEuro(price.breakdown.total_incl_cents) : 'geen prijs')

function addDays(iso: string, days: number): string {
  const date = new Date(iso)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

export const useStudioStore = create<StudioData & StudioActions>()(
  persist(
    (set, get) => ({
      ...initialStudio(),
      history: { past: [], future: [] },

      setDesign: (config, source, layout) =>
        set((s) => ({
          design: config,
          designSource: source,
          layout: layout ?? s.layout,
          history: { past: [...s.history.past, momentopname(s)].slice(-MAX_GESCHIEDENIS), future: [] },
        })),
      clearDesign: () =>
        set((s) => ({
          design: null,
          designSource: null,
          layout: {},
          history: { past: [...s.history.past, momentopname(s)].slice(-MAX_GESCHIEDENIS), future: [] },
        })),
      undo: () =>
        set((s) => {
          const vorige = s.history.past.at(-1)
          if (!vorige) return {}
          return { ...vorige, history: { past: s.history.past.slice(0, -1), future: [momentopname(s), ...s.history.future] } }
        }),
      redo: () =>
        set((s) => {
          const volgende = s.history.future[0]
          if (!volgende) return {}
          return { ...volgende, history: { past: [...s.history.past, momentopname(s)], future: s.history.future.slice(1) } }
        }),

      submitInquiry: ({ contact, consent, now = new Date().toISOString() }) => {
        const { design, designSource, welfareSet, lastRef, chat } = get()
        if (!design) throw new Error('Er is geen ontwerp om aan te vragen.')
        const refNumber = lastRef + 1
        const ref = `HS-${now.slice(0, 4)}-${refNumber}`
        const inquiry: Inquiry = {
          ref,
          created_at: now,
          source: designSource ?? 'configurator',
          status: 'ontvangen',
          config: structuredClone(design),
          price: priceConfiguration(design),
          validation: validateConfiguration(design, { welfareSet }),
          welfare_set: welfareSet,
          contact,
          consent,
          chat: consent.share_chat && chat.messages.length > 0 ? chat.messages.map((m) => ({ role: m.role, text: m.text })) : null,
        }
        set((s) => ({
          lastRef: refNumber,
          inquiries: [inquiry, ...s.inquiries],
          audit: [
            ...s.audit,
            {
              at: now,
              actor: 'klant',
              action: 'aanvraag ingediend',
              ref,
              detail: inquiry.price.ok ? 'Met indicatieprijs.' : 'Zonder prijs: de prijsmotor gaf geen totaal.',
            },
          ],
        }))
        return inquiry
      },

      startReview: (inquiryRef, now = new Date().toISOString()) => {
        const { inquiries, quotes, lastQuote } = get()
        const inquiry = inquiries.find((i) => i.ref === inquiryRef)
        if (!inquiry) return null
        const existing = quotes.find((q) => q.inquiry_ref === inquiryRef)
        if (existing) return existing
        const number = lastQuote + 1
        const quote: Quote = {
          ref: `OF-${now.slice(0, 4)}-${String(number).padStart(4, '0')}`,
          inquiry_ref: inquiryRef,
          status: 'concept',
          created_at: now,
          options: {},
          price: priceConfiguration(inquiry.config),
          approved_by: null,
          approved_at: null,
          exception_reason: null,
          hold_reason: null,
          sent_at: null,
          valid_until: null,
        }
        set((s) => ({
          lastQuote: number,
          quotes: [...s.quotes, quote],
          inquiries: s.inquiries.map((i) => (i.ref === inquiryRef && i.status === 'ontvangen' ? { ...i, status: 'in_behandeling' } : i)),
          audit: [
            ...s.audit,
            {
              at: now,
              actor: 'systeem',
              action: 'concept-offerte gemaakt',
              ref: inquiryRef,
              detail: `${quote.ref}, uit het ontwerp en de prijsmotor (${totalText(quote.price)}). De aanvraag staat nu op in behandeling.`,
            },
          ],
        }))
        return quote
      },

      addAdjustment: (quoteRef, adjustment, now = new Date().toISOString()) => {
        const found = editableQuote(get(), quoteRef)
        if (!found.ok) return found
        const { quote, inquiry } = found
        if (!hasText(adjustment.reason)) return { ok: false, error: 'Schrijf op waarom je de prijs aanpast.' }
        if (!Number.isInteger(adjustment.cents) || adjustment.cents === 0) return { ok: false, error: 'Vul een bedrag in.' }
        const options: PriceOptions = { ...quote.options, adjustments: [...(quote.options.adjustments ?? []), adjustment] }
        const price = priceConfiguration(inquiry.config, options)
        if (!price.ok && price.problems.some((p) => p.kind === 'negative_total')) {
          return { ok: false, error: 'Dan komt het totaal onder nul.' }
        }
        set((s) => ({
          quotes: s.quotes.map((q) => (q.ref === quoteRef ? { ...q, options, price } : q)),
          audit: [
            ...s.audit,
            {
              at: now,
              actor: 'medewerker',
              action: 'prijs aangepast',
              ref: inquiry.ref,
              detail: `${adjustment.label} ${formatEuro(adjustment.cents)} exclusief btw. Totaal van ${totalText(quote.price)} naar ${totalText(price)}. Reden: ${adjustment.reason.trim()}`,
            },
          ],
        }))
        return { ok: true }
      },

      setManualPrice: (quoteRef, sku, unitCents, reason, now = new Date().toISOString()) => {
        const found = editableQuote(get(), quoteRef)
        if (!found.ok) return found
        const { quote, inquiry } = found
        if (!hasText(reason)) return { ok: false, error: 'Schrijf op waarom je deze prijs kiest.' }
        if (!Number.isInteger(unitCents) || unitCents < 0) return { ok: false, error: 'Vul een bedrag in.' }
        const options: PriceOptions = {
          ...quote.options,
          manual_prices: { ...quote.options.manual_prices, [sku]: { unit_cents: unitCents, reason: reason.trim() } },
        }
        const price = priceConfiguration(inquiry.config, options)
        const name = catalog.components.find((c) => c.sku === sku)?.name ?? sku
        set((s) => ({
          quotes: s.quotes.map((q) => (q.ref === quoteRef ? { ...q, options, price } : q)),
          audit: [
            ...s.audit,
            {
              at: now,
              actor: 'medewerker',
              action: 'handmatige prijs',
              ref: inquiry.ref,
              detail: `${name}: van geen prijs naar ${formatEuro(unitCents)} per eenheid exclusief btw. Totaal van ${totalText(quote.price)} naar ${totalText(price)}. Reden: ${reason.trim()}`,
            },
          ],
        }))
        return { ok: true }
      },

      approveQuote: (quoteRef, reason, now = new Date().toISOString()) => {
        const found = editableQuote(get(), quoteRef)
        if (!found.ok) return found
        const { quote, inquiry } = found
        if (!quote.price.ok) return { ok: false, error: 'Zonder prijs kun je niet goedkeuren. Los eerst op wat er ontbreekt.' }
        const blocked = inquiry.validation.blocking > 0
        if (blocked && !hasText(reason)) {
          return { ok: false, error: 'Er is een blokkade. Schrijf op waarom je toch goedkeurt.' }
        }
        const exception = blocked && hasText(reason) ? reason.trim() : null
        set((s) => ({
          quotes: s.quotes.map((q) =>
            q.ref === quoteRef
              ? { ...q, status: 'goedgekeurd', approved_by: STAFF_NAME, approved_at: now, exception_reason: exception }
              : q,
          ),
          audit: [
            ...s.audit,
            {
              at: now,
              actor: 'medewerker',
              action: 'offerte goedgekeurd',
              ref: inquiry.ref,
              detail: `${quote.ref}, ${totalText(quote.price)}.${exception ? ` Uitzondering bij een blokkade: ${exception}` : ''}`,
            },
          ],
        }))
        return { ok: true }
      },

      holdQuote: (quoteRef, reason, now = new Date().toISOString()) => {
        const quote = get().quotes.find((q) => q.ref === quoteRef)
        if (!quote) return { ok: false, error: 'Deze offerte bestaat niet.' }
        if (quote.status !== 'concept' && quote.status !== 'goedgekeurd') {
          return { ok: false, error: 'Deze offerte kun je niet meer tegenhouden.' }
        }
        if (!hasText(reason)) return { ok: false, error: 'Schrijf op waarom je de offerte tegenhoudt.' }
        set((s) => ({
          quotes: s.quotes.map((q) => (q.ref === quoteRef ? { ...q, status: 'tegengehouden', hold_reason: reason.trim() } : q)),
          audit: [
            ...s.audit,
            { at: now, actor: 'medewerker', action: 'offerte tegengehouden', ref: quote.inquiry_ref, detail: `${quote.ref}. Reden: ${reason.trim()}` },
          ],
        }))
        return { ok: true }
      },

      sendQuote: (quoteRef, now = new Date().toISOString()) => {
        const quote = get().quotes.find((q) => q.ref === quoteRef)
        if (!quote) return { ok: false, error: 'Deze offerte bestaat niet.' }
        if (quote.status !== 'goedgekeurd' || !quote.price.ok) {
          // B3: verzenden zonder goedkeuring wordt geweigerd en gelogd.
          set((s) => ({
            audit: [
              ...s.audit,
              {
                at: now,
                actor: 'systeem',
                action: 'verzenden geweigerd',
                ref: quote.inquiry_ref,
                detail: `${quote.ref} is niet goedgekeurd (status: ${quote.status}).`,
              },
            ],
          }))
          return { ok: false, error: 'Een offerte gaat pas weg als een medewerker hem heeft goedgekeurd.' }
        }
        const validUntil = addDays(now, QUOTE_VALID_DAYS)
        set((s) => ({
          quotes: s.quotes.map((q) => (q.ref === quoteRef ? { ...q, status: 'verzonden', sent_at: now, valid_until: validUntil } : q)),
          inquiries: s.inquiries.map((i) => (i.ref === quote.inquiry_ref ? { ...i, status: 'offerte_klaar' } : i)),
          audit: [
            ...s.audit,
            {
              at: now,
              actor: 'medewerker',
              action: 'offerte verzonden (demo)',
              ref: quote.inquiry_ref,
              detail: `${quote.ref}. Er is geen e-mail verstuurd. De klant ziet de offerte op de pagina van de aanvraag.`,
            },
          ],
        }))
        return { ok: true }
      },

      setWelfareSet: (id, now = new Date().toISOString()) => {
        const { welfareSet } = get()
        const next = ruleSets.find((r) => r.id === id && r.kind === 'welzijn')
        if (!next) return { ok: false, error: 'Deze regelset bestaat niet.' }
        if (id === welfareSet) return { ok: true }
        const old = ruleSets.find((r) => r.id === welfareSet)
        set((s) => ({
          welfareSet: id,
          audit: [
            ...s.audit,
            {
              at: now,
              actor: 'beheerder',
              action: 'welzijnsregels gewijzigd',
              ref: null,
              detail: `Van "${old?.name ?? welfareSet}" naar "${next.name}". Geldt voor nieuwe ontwerpen en aanvragen.`,
            },
          ],
        }))
        return { ok: true }
      },

      setChat: (messages, session) => set({ chat: { messages, session } }),
      resetChat: () => set({ chat: { messages: [], session: emptySession() } }),

      log: ({ at = new Date().toISOString(), ...entry }) => set((s) => ({ audit: [...s.audit, { at, ...entry }] })),
    }),
    {
      name: `${STORAGE_PREFIX}studio`,
      version: 1,
      partialize: (s): StudioData => ({
        design: s.design,
        designSource: s.designSource,
        layout: s.layout,
        welfareSet: s.welfareSet,
        inquiries: s.inquiries,
        quotes: s.quotes,
        audit: s.audit,
        chat: s.chat,
        lastRef: s.lastRef,
        lastQuote: s.lastQuote,
      }),
      // De klaargezette aanvragen komen erbij als ze er nog niet zijn, ook in een browser van vóór ronde 4.
      merge: (persisted, current) => withSeeds({ ...current, ...(persisted as Partial<StudioData>) }),
    },
  ),
)

/** Een offerte die de medewerker nog mag aanpassen of goedkeuren: alleen een concept. */
function editableQuote(
  s: StudioData,
  quoteRef: string,
): { ok: true; quote: Quote; inquiry: Inquiry } | { ok: false; error: string } {
  const quote = s.quotes.find((q) => q.ref === quoteRef)
  const inquiry = quote ? s.inquiries.find((i) => i.ref === quote.inquiry_ref) : undefined
  if (!quote || !inquiry) return { ok: false, error: 'Deze offerte bestaat niet.' }
  if (quote.status !== 'concept') return { ok: false, error: 'Alleen een concept kun je nog aanpassen of goedkeuren.' }
  return { ok: true, quote, inquiry }
}

function momentopname(s: StudioData): Momentopname {
  return { design: s.design, designSource: s.designSource, layout: s.layout }
}

export function resetStudio(): void {
  useStudioStore.setState({ ...initialStudio(), history: { past: [], future: [] } })
}

export function quoteFor(quotes: Quote[], inquiryRef: string): Quote | undefined {
  return quotes.find((q) => q.inquiry_ref === inquiryRef)
}

/** De offerte die de klant mag zien: alleen een verzonden offerte. Een concept of goedgekeurde offerte nog niet. */
export function sentQuoteFor(quotes: Quote[], inquiryRef: string): Quote | undefined {
  return quotes.find((q) => q.inquiry_ref === inquiryRef && q.status === 'verzonden')
}
