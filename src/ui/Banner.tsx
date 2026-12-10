/** Deze tekst staat op elke pagina, ook in de printweergave. De site is openbaar en mag niet op de echte winkel lijken. */
export const BANNER_TEXT =
  'Schoolproject (Avans, minor AI Marketing- en Salesadviseur). Fictieve demo met testprijzen. Geen officiële site van Kippenhuis.nl.'

export function Banner() {
  return (
    <div role="note" aria-label="Demo-melding" className="bg-banner text-on-banner">
      <p className="mx-auto max-w-5xl px-4 py-2 text-sm leading-snug">{BANNER_TEXT}</p>
    </div>
  )
}
