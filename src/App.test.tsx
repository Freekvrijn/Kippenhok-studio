import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { STORAGE_PREFIX, resetDemo, useDemoStore } from './app/demoStore'
import { roleForPath } from './app/roles'
import { BANNER_TEXT } from './ui/Banner'

function openPagina(pad: string) {
  window.location.hash = `#${pad}`
  return render(<App />)
}

beforeEach(() => {
  localStorage.clear()
  useDemoStore.setState({ role: 'klant' })
  window.location.hash = '#/'
})

describe('demo-melding en vindbaarheid', () => {
  it.each(['/', '/advies', '/samenstellen', '/aanvraag', '/offerte/HS-2026-1001', '/medewerker', '/beheer', '/testverslag', '/over', '/bestaat-niet'])(
    'toont de banner op %s',
    (pad) => {
      openPagina(pad)
      expect(screen.getByRole('note', { name: 'Demo-melding' })).toHaveTextContent(BANNER_TEXT)
    },
  )

  it('heeft de afgesproken bannertekst', () => {
    expect(BANNER_TEXT).toBe(
      'Schoolproject (Avans, minor AI Marketing- en Salesadviseur). Fictieve demo met testprijzen. Geen officiële site van Kippenhuis.nl.',
    )
  })

  it('zet noindex in index.html, zodat de site niet in zoekmachines komt', () => {
    const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8')
    expect(html).toContain('<meta name="robots" content="noindex" />')
  })
})

describe('demo-rollen', () => {
  it('start als klant op Advies, zonder startpagina', async () => {
    openPagina('/')
    expect(screen.getByRole('radio', { name: 'Klant' })).toBeChecked()
    expect(await screen.findByRole('heading', { level: 1, name: 'Advies' })).toBeInTheDocument()
    expect(window.location.hash).toBe('#/advies')
  })

  it('het menu van de klant heeft alleen Advies en Samenstellen, de rest staat onderaan', () => {
    openPagina('/advies')
    const menu = screen.getByRole('navigation', { name: 'Hoofdmenu' })
    expect(within(menu).getAllByRole('link').map((l) => l.textContent)).toEqual(['Advies', 'Samenstellen'])
    const voet = screen.getByRole('contentinfo')
    expect(within(voet).getByRole('link', { name: 'Testverslag' })).toBeInTheDocument()
    expect(within(voet).getByRole('link', { name: 'Over dit project' })).toBeInTheDocument()
  })

  it('wisselt naar de medewerker en de beheerder', async () => {
    const user = userEvent.setup()
    openPagina('/')

    await user.click(screen.getByRole('radio', { name: 'Medewerker' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Aanvragen' })).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Medewerker' })).toBeChecked())

    await user.click(screen.getByRole('radio', { name: 'Beheerder' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Catalogus en prijzen' })).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Beheerder' })).toBeChecked())
  })

  it('laat de rol volgen uit het adres bij een directe link', async () => {
    openPagina('/medewerker')
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Medewerker' })).toBeChecked())
  })

  it('koppelt paden aan de juiste rol', () => {
    expect(roleForPath('/')).toBe('klant')
    expect(roleForPath('/medewerker')).toBe('medewerker')
    expect(roleForPath('/medewerker/aanvraag/1')).toBe('medewerker')
    expect(roleForPath('/beheer')).toBe('beheerder')
    expect(roleForPath('/advies')).toBe('klant')
    expect(roleForPath('/samenstellen')).toBe('klant')
    expect(roleForPath('/offerte/HS-2026-1001')).toBe('klant')
    expect(roleForPath('/over')).toBeNull()
    expect(roleForPath('/testverslag')).toBeNull()
  })
})

describe('demo resetten', () => {
  it('wist alleen de gegevens van deze demo', () => {
    localStorage.setItem(`${STORAGE_PREFIX}aanvragen`, '[1]')
    localStorage.setItem('iets-anders', 'blijft')
    useDemoStore.setState({ role: 'beheerder' })

    resetDemo()

    expect(localStorage.getItem(`${STORAGE_PREFIX}aanvragen`)).toBeNull()
    expect(localStorage.getItem('iets-anders')).toBe('blijft')
    expect(useDemoStore.getState().role).toBe('klant')
  })

  it('zet je via de knop terug naar de startpagina van de klant', async () => {
    const user = userEvent.setup()
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    openPagina('/beheer')

    await user.click(screen.getByRole('button', { name: 'Demo resetten' }))

    expect(await screen.findByRole('status')).toHaveTextContent('De demo is teruggezet naar het begin.')
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Klant' })).toBeChecked())
  })

  it('doet niets als je de vraag annuleert', async () => {
    const user = userEvent.setup()
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    openPagina('/beheer')

    await user.click(screen.getByRole('button', { name: 'Demo resetten' }))

    expect(screen.getByRole('heading', { level: 1, name: 'Catalogus en prijzen' })).toBeInTheDocument()
  })
})
