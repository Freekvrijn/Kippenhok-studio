import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { emptySession, type ChatMessage, type ChatSession } from '../ai'
import {
  DEFAULT_WELFARE_SET,
  priceConfiguration,
  validateConfiguration,
  type Configuration,
  type PriceBreakdown,
  type PriceResult,
  type ValidationResult,
} from '../core'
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

/** Offerte die een medewerker maakt. Komt in ronde 4. Hier alleen het type, zodat de klant de status ziet. */
export type QuoteStatus = 'concept' | 'goedgekeurd' | 'tegengehouden' | 'verzonden'

export interface Quote {
  ref: string
  inquiry_ref: string
  status: QuoteStatus
  created_at: string
  price: PriceBreakdown
  approved_by: string | null
  approved_at: string | null
  valid_until: string | null
}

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
  welfareSet: string
  inquiries: Inquiry[]
  quotes: Quote[]
  audit: AuditEntry[]
  chat: { messages: ChatMessage[]; session: ChatSession }
  /** Teller voor referentienummers. */
  lastRef: number
}

interface StudioActions {
  setDesign: (config: Configuration, source: DesignSource) => void
  clearDesign: () => void
  submitInquiry: (input: {
    contact: ContactDetails
    consent: Inquiry['consent']
    now?: string
  }) => Inquiry
  setChat: (messages: ChatMessage[], session: ChatSession) => void
  resetChat: () => void
  log: (entry: Omit<AuditEntry, 'at'> & { at?: string }) => void
}

export function initialStudio(): StudioData {
  return {
    design: null,
    designSource: null,
    welfareSet: DEFAULT_WELFARE_SET,
    inquiries: [],
    quotes: [],
    audit: [],
    chat: { messages: [], session: emptySession() },
    lastRef: 1000,
  }
}

export const useStudioStore = create<StudioData & StudioActions>()(
  persist(
    (set, get) => ({
      ...initialStudio(),

      setDesign: (config, source) => set({ design: config, designSource: source }),
      clearDesign: () => set({ design: null, designSource: null }),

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
        welfareSet: s.welfareSet,
        inquiries: s.inquiries,
        quotes: s.quotes,
        audit: s.audit,
        chat: s.chat,
        lastRef: s.lastRef,
      }),
    },
  ),
)

export function resetStudio(): void {
  useStudioStore.setState(initialStudio())
}

/** De offerte die de klant mag zien: alleen een verzonden offerte. Een concept of goedgekeurde offerte nog niet. */
export function sentQuoteFor(quotes: Quote[], inquiryRef: string): Quote | undefined {
  return quotes.find((q) => q.inquiry_ref === inquiryRef && q.status === 'verzonden')
}
