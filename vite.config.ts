import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// De site draait op GitHub Pages onder /Kippenhok-studio/ (let op de hoofdletter K).
export default defineConfig({
  base: '/Kippenhok-studio/',
  plugins: [react(), tailwindcss()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
})
