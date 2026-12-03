/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Playwright runs a second copy on other ports, so both can be set from the environment.
const apiPort = process.env.ACCOUNTABLE_API_PORT ?? '8000'
const webPort = Number(process.env.ACCOUNTABLE_WEB_PORT ?? 5173)

export default defineConfig({
  plugins: [react()],
  server: {
    port: webPort,
    strictPort: true,
    // Vite allows any localhost origin by default, and that reaches the /api proxy too.
    // The app's pages are same-origin, so no other page needs CORS.
    cors: false,
    proxy: { '/api': `http://127.0.0.1:${apiPort}` },
  },
  test: {
    environment: 'jsdom',
    // Every unit test runs in under a second on this computer; CI's machine is slower.
    testTimeout: process.env.CI ? 10_000 : 1_000,
    // The app never reads these, and a filled-in shell must not change that in tests.
    env: { SUPABASE_URL: '', SUPABASE_PUBLISHABLE_KEY: '', DATABASE_URL: '' },
    setupFiles: ['./src/test-setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    css: false,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.test.{ts,tsx}',
        'src/test/**',
        'src/test-setup.ts',
        'src/lib/api-types.ts',
      ],
      reporter: ['text-summary', 'text'],
      thresholds: { lines: 80, statements: 80, functions: 80, branches: 80 },
    },
  },
})
