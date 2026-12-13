import { render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import App from '../App'
import { useDemoStore } from '../app/demoStore'
import { resetStudio } from '../app/studioStore'
import { GOLDEN_CASES } from '../core/golden/prijs.golden'

function openPagina(pad: string) {
  window.location.hash = `#${pad}`
  return render(<App />)
}

beforeEach(() => {
  localStorage.clear()
  resetStudio()
  useDemoStore.setState({ role: 'klant' })
})

describe('testverslag', () => {
  it('zet voor leerdoel 1 de handberekening naast de prijsmotor, en die klopt', () => {
    openPagina('/testverslag')
    const g01 = screen.getByRole('region', { name: /^G01\./ })
    expect(within(g01).getByText('Met de hand').nextElementSibling).toHaveTextContent(/€\s608,29/)
    expect(within(g01).getByText('Prijsmotor').nextElementSibling).toHaveTextContent(/€\s608,29/)
    expect(within(g01).getByText('klopt')).toBeInTheDocument()
    const g03 = screen.getByRole('region', { name: /^G03\./ })
    expect(within(g03).getByText('Prijsmotor').nextElementSibling).toHaveTextContent(/^geen prijs \(Voor "Kleur op maat"/)
    expect(within(g03).getByText('klopt')).toBeInTheDocument()
  })

  it('alle golden cases kloppen, en het verslag zegt dat', () => {
    openPagina('/testverslag')
    expect(screen.getByText(`Alle ${GOLDEN_CASES.length} golden cases: allemaal gelijk`)).toBeInTheDocument()
    expect(screen.queryByText('klopt niet')).not.toBeInTheDocument()
  })

  it('zegt eerlijk wat niet gebouwd en niet getest is', () => {
    openPagina('/testverslag')
    expect(screen.getAllByText('Niet gebouwd')).toHaveLength(3)
    const mensen = screen.getByRole('region', { name: 'Test met mensen' })
    expect(mensen).toHaveTextContent('Nog niet gedaan.')
    expect(mensen).toHaveTextContent('Nog in te vullen.')
  })
})

describe('over dit project', () => {
  it('zegt wat je kunt proberen en verwijst naar het testverslag', () => {
    openPagina('/over')
    expect(screen.getByRole('heading', { name: 'Wat kun je proberen?' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'testverslag' })).toHaveAttribute('href', '#/testverslag')
  })
})
