import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { RoleId } from './roles'

/**
 * Alle demo-gegevens in localStorage beginnen met dit voorvoegsel.
 * Zo kan "Demo resetten" ze in één keer wissen.
 */
export const STORAGE_PREFIX = 'hokstudio:'

interface DemoState {
  role: RoleId
  setRole: (role: RoleId) => void
}

export const useDemoStore = create<DemoState>()(
  persist(
    (set) => ({
      role: 'klant',
      setRole: (role) => set({ role }),
    }),
    { name: `${STORAGE_PREFIX}demo`, version: 1 },
  ),
)

/** Zet de demo terug naar het begin: wist alles wat deze site in de browser heeft bewaard. */
export function resetDemo(): void {
  const keys: string[] = []
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i)
    if (key?.startsWith(STORAGE_PREFIX)) keys.push(key)
  }
  keys.forEach((key) => localStorage.removeItem(key))
  useDemoStore.setState({ role: 'klant' })
}
