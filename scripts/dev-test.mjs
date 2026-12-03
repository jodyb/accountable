// Runs the app the way the end-to-end tests do, for ui-check and for looking around
// without Supabase: a freshly seeded temp database, test mode and the stand-in sign-in.
// It never reads .env, so it can run next to `npm run dev`.
import { spawn } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const API_PORT = '8200'
const WEB_PORT = '5175'
const database = join(mkdtempSync(join(tmpdir(), 'accountable-dev-test-')), 'dev-test.db')

const env = { ...process.env, ACCOUNTABLE_TEST: '1', ACCOUNTABLE_DB: database }
for (const name of [
  'DATABASE_URL',
  'SUPABASE_URL',
  'SUPABASE_PUBLISHABLE_KEY',
  'RENDER_EXTERNAL_HOSTNAME',
]) {
  delete env[name]
}

const children = [
  spawn('uv', ['run', 'uvicorn', 'accountable.main:app', '--port', API_PORT], {
    stdio: 'inherit',
    env,
  }),
  spawn('npm', ['run', 'dev', '-w', 'frontend'], {
    stdio: 'inherit',
    env: { ...env, ACCOUNTABLE_API_PORT: API_PORT, ACCOUNTABLE_WEB_PORT: WEB_PORT },
    shell: process.platform === 'win32', // npm is a .cmd file on Windows
  }),
]

function stopAll(code) {
  for (const child of children) child.kill()
  process.exit(code)
}
for (const child of children) child.on('exit', (code) => stopAll(code ?? 1))
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => stopAll(0))

function localToday() {
  const now = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

async function reseedWhenReady() {
  const api = `http://127.0.0.1:${API_PORT}/api`
  for (let attempt = 0; attempt < 120; attempt++) {
    try {
      if ((await fetch(`${api}/health`)).ok) {
        await fetch(`${api}/test/reseed`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ today: localToday() }),
        })
        console.log(
          `\nAccountable (test mode) at http://localhost:${WEB_PORT}` +
            '\nSign in as sam@example.com or alex@example.com; their test passwords are in backend/accountable/fake_auth.py.\n',
        )
        return
      }
    } catch {
      // not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  console.error('The backend did not start.')
  stopAll(1)
}

void reseedWhenReady()
