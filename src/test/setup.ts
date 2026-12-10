import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// jsdom kent scrollTo niet. De app roept het aan na een paginawissel.
window.scrollTo = vi.fn()

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})
