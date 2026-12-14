// @ts-check
// Starts the MarkGPT server. Settings come from environment variables (see .env.example).

import dotenv from 'dotenv'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createApp } from './app.js'
import { ConfigError, loadConfig } from './config.js'

dotenv.config({ quiet: true })

let config
try {
  config = loadConfig()
} catch (error) {
  if (error instanceof ConfigError) {
    console.error(`Invalid configuration: ${error.message}`)
    process.exit(1)
  }
  throw error
}

// Serve the built front end (npm run build) from the same origin when it exists,
// unless STATIC_DIR points somewhere else.
const defaultDist = fileURLToPath(new URL('../dist', import.meta.url))
if (!config.staticDir && existsSync(defaultDist)) config = { ...config, staticDir: defaultDist }

const app = createApp({ config })
const server = app.listen(config.port, () => {
  console.log(`MarkGPT server is running on http://localhost:${config.port} (model: ${config.model})`)
  if (config.staticDir) console.log(`Serving the front end from ${config.staticDir}`)
  if (!config.apiKey) {
    console.warn('Warning: OPENAI_API_KEY is not set. Requests will fail until you add it to .env.')
  }
})

for (const signal of /** @type {const} */ (['SIGINT', 'SIGTERM'])) {
  process.on(signal, () => server.close(() => process.exit(0)))
}
