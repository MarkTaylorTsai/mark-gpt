// @ts-check
// Reads and validates the server's settings from environment variables.

/**
 * @typedef {object} Config
 * @property {string | undefined} apiKey      OpenAI API key (OPENAI_API_KEY, or the older API_KEY)
 * @property {string} model                   Chat model (OPENAI_MODEL)
 * @property {number} maxTokens               Upper limit per reply (OPENAI_MAX_TOKENS)
 * @property {string} openaiBaseUrl           API base URL (OPENAI_BASE_URL), for proxies or compatible APIs
 * @property {number} port                    HTTP port (PORT)
 * @property {string[]} corsOrigins           Allowed browser origins (CORS_ORIGIN, comma-separated); empty = any
 * @property {number} rateLimitPerMinute      Chat requests per client IP per minute (RATE_LIMIT_PER_MINUTE); 0 = off
 * @property {boolean | number | string} trustProxy  Express "trust proxy" setting (TRUST_PROXY)
 * @property {string | null} staticDir        Folder with the built front end to serve (STATIC_DIR), or null
 */

export class ConfigError extends Error {}

/**
 * @param {string | undefined} raw
 * @param {string} name
 * @param {number} fallback
 * @param {{ min?: number, max?: number }} [range]
 */
function intFromEnv(raw, name, fallback, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  if (raw === undefined || raw.trim() === '') return fallback
  const value = Number(raw)
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new ConfigError(`${name} must be a whole number between ${min} and ${max} (got "${raw}")`)
  }
  return value
}

/** @param {string | undefined} raw */
function parseTrustProxy(raw) {
  if (raw === undefined || raw.trim() === '') return false
  if (raw === 'true') return true
  if (raw === 'false') return false
  if (/^\d+$/.test(raw)) return Number(raw)
  return raw // e.g. "loopback" or a list of addresses
}

/**
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {Config}
 */
export function loadConfig(env = process.env) {
  const openaiBaseUrl = (env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '')
  try {
    new URL(openaiBaseUrl)
  } catch {
    throw new ConfigError(`OPENAI_BASE_URL is not a valid URL (got "${env.OPENAI_BASE_URL}")`)
  }

  return {
    apiKey: env.OPENAI_API_KEY || env.API_KEY || undefined,
    model: env.OPENAI_MODEL?.trim() || 'gpt-4o-mini',
    maxTokens: intFromEnv(env.OPENAI_MAX_TOKENS, 'OPENAI_MAX_TOKENS', 1000, { min: 1, max: 128000 }),
    openaiBaseUrl,
    port: intFromEnv(env.PORT, 'PORT', 8000, { min: 1, max: 65535 }),
    corsOrigins: (env.CORS_ORIGIN || '')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    rateLimitPerMinute: intFromEnv(env.RATE_LIMIT_PER_MINUTE, 'RATE_LIMIT_PER_MINUTE', 20, { max: 10000 }),
    trustProxy: parseTrustProxy(env.TRUST_PROXY),
    staticDir: env.STATIC_DIR?.trim() || null,
  }
}
