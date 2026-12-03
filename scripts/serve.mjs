// Runs the backend with its settings from .env.
//   node scripts/serve.mjs dev    uvicorn with reload on :8000, always on the local SQLite file (C13)
//   node scripts/serve.mjs start  the built app as Render runs it, on PORT (8000 by default) (R50)
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'

const mode = process.argv[2]
if (mode !== 'dev' && mode !== 'start') {
  console.error('Usage: node scripts/serve.mjs dev|start')
  process.exit(2)
}

if (existsSync('.env')) process.loadEnvFile('.env')

const args = ['run', 'uvicorn', 'accountable.main:app']
if (mode === 'dev') {
  // npm run dev keeps the local SQLite file even when .env names Supabase's database.
  delete process.env.DATABASE_URL
  args.push('--port', '8000', '--reload', '--reload-dir', 'backend/accountable')
} else {
  // Without the built pages the server would answer every page with a bare 404 (R49).
  if (!existsSync('frontend/dist/index.html')) {
    console.error('The frontend is not built. Run `npm run build` first, then `npm start`.')
    process.exit(1)
  }
  args.push('--port', process.env.PORT ?? '8000')
  // Reachable from outside only on Render; locally it stays on this computer.
  if (process.env.RENDER) args.push('--host', '0.0.0.0')
}

const server = spawn('uv', args, { stdio: 'inherit', env: process.env })
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.kill(signal))
}
server.on('exit', (code, signal) => process.exit(code ?? (signal ? 1 : 0)))
