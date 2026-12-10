import { useEffect } from 'react'

export const SITE_TITLE = 'Hok-Studio (schoolproject, demo)'

/** Zet de titel van het tabblad, zodat je aan de titel ziet op welke pagina je bent. */
export function usePageTitle(title: string): void {
  useEffect(() => {
    document.title = `${title} · ${SITE_TITLE}`
    return () => {
      document.title = SITE_TITLE
    }
  }, [title])
}
