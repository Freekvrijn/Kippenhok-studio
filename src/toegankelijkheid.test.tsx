import { render } from '@testing-library/react'
import axe from 'axe-core'
import { beforeEach, describe, expect, it } from 'vitest'
import App from './App'
import { useDemoStore } from './app/demoStore'
import { resetStudio, useStudioStore } from './app/studioStore'
import { BASIS } from './core/golden/prijs.golden'
import { VERZONNEN_CONTACT } from './customer/AanvraagPage'

/**
 * Automatische controle op toegankelijkheid met axe-core (WCAG 2.1 A en AA) op elke pagina.
 * jsdom kan geen kleurcontrast meten. Dat is apart in headless Chrome gecontroleerd (zie het testverslag).
 */
const PAGINAS = [
  '/',
  '/advies',
  '/samenstellen?stap=1',
  '/samenstellen?stap=3',
  '/samenstellen?stap=5',
  '/samenstellen?stap=7',
  '/aanvraag',
  '/offerte/HS-2026-1001',
  '/medewerker',
  '/medewerker/aanvraag/HS-2026-0002',
  '/medewerker/logboek',
  '/beheer',
  '/testverslag',
  '/over',
]

beforeEach(() => {
  localStorage.clear()
  resetStudio()
  useDemoStore.setState({ role: 'klant' })
  useStudioStore.getState().setDesign(BASIS, 'configurator')
  useStudioStore.getState().submitInquiry({ contact: VERZONNEN_CONTACT, consent: { processing: true, contact: true, share_chat: false } })
})

describe('toegankelijkheid (axe-core, WCAG 2.1 A en AA)', () => {
  it.each(PAGINAS)('%s heeft geen fouten', async (pad) => {
    window.location.hash = `#${pad}`
    render(<App />)
    const result = await axe.run(document.body, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] },
      rules: { 'color-contrast': { enabled: false } },
    })
    const fouten = result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)
    expect(fouten).toEqual([])
  }, 20000)
})
