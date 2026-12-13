import type { Cents, Unit } from './types'

/** Btw over een bedrag in centen. Rondt af op hele centen, een halve cent gaat omhoog. Rekent alleen met gehele getallen. */
export function taxCents(amount: Cents, ratePct: number): Cents {
  return Math.floor((amount * ratePct + 50) / 100)
}

/** Regelbedrag voor een aantal in duizendsten. Een halve cent gaat omhoog. */
export function lineCents(qtyMilli: number, unitCents: Cents): Cents {
  return Math.floor((qtyMilli * unitCents + 500) / 1000)
}

const NBSP = String.fromCharCode(160)

/** "€ 608,29", met een vaste spatie na het euroteken. Altijd dezelfde schrijfwijze, zodat een bedrag overal letterlijk gelijk is. */
export function formatEuro(cents: Cents): string {
  const negative = cents < 0
  const abs = Math.abs(cents)
  const euros = Math.floor(abs / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  const rest = (abs % 100).toString().padStart(2, '0')
  return `${negative ? '-' : ''}€${NBSP}${euros},${rest}`
}

/** Getal met een Nederlandse komma en maximaal twee decimalen, zonder overbodige nullen. */
export function formatNumber(value: number): string {
  const rounded = Math.round(value * 100) / 100
  return rounded.toString().replace('.', ',')
}

/** "3 stuks", "0,96 m²", "10 m". */
export function formatQty(qtyMilli: number, unit: Unit): string {
  const value = formatNumber(qtyMilli / 1000)
  if (unit === 'm2') return `${value} m²`
  if (unit === 'm') return `${value} m`
  return `${value} ${qtyMilli === 1000 ? 'stuk' : 'stuks'}`
}

/** Millimeters als meters: 1200 wordt "1,2 m". */
export function formatMeters(mm: number): string {
  return `${formatNumber(mm / 1000)} m`
}

const MONTHS = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december']

/** "2026-12-10" of een volledige ISO-tijd wordt "10 december 2026". Zonder Intl, zodat het overal gelijk is. */
export function formatDate(iso: string): string {
  const [year, month, day] = iso.slice(0, 10).split('-').map(Number)
  return `${day} ${MONTHS[(month ?? 1) - 1]} ${year}`
}

/**
 * Een bedrag zoals een medewerker het intypt naar hele centen: "25", "25,5", "25,50", "1.250,00" of "25.50".
 * Geeft null als het geen geldig bedrag is. Negatieve bedragen kan het niet lezen: korting of toeslag kies je apart.
 */
export function parseEuro(text: string): Cents | null {
  const t = text.trim().replace(/^€/, '').replace(/\s/g, '')
  let normalized: string
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(t)) normalized = t.replace(/\./g, '').replace(',', '.')
  else if (/^\d+(,\d{1,2})?$/.test(t)) normalized = t.replace(',', '.')
  else if (/^\d+(\.\d{1,2})?$/.test(t)) normalized = t
  else return null
  const [euros = '0', cents = ''] = normalized.split('.')
  return Number(euros) * 100 + Number(cents.padEnd(2, '0'))
}
