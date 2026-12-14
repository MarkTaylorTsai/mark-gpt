/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// `npm run build` makes a build served from the site root (the Express server or Docker).
// `npm run deploy` builds with --mode pages for https://marktaylortsai.github.io/mark-gpt/.
export default defineConfig(({ mode }) => ({
  base: mode === 'pages' ? '/mark-gpt/' : '/',
  plugins: [react()],
  server: {
    port: 3000,
    // In development the front end calls the Express server through this proxy.
    proxy: {
      '/completions': 'http://localhost:8000',
      '/health': 'http://localhost:8000',
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'server/**/*.test.js'],
    restoreMocks: true,
  },
}))
