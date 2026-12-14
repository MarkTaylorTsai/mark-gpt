// @ts-check
// The Express app: a small, validated proxy from the browser to OpenAI's
// Chat Completions API. Built by a factory so tests can pass a fake fetch.

import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { rateLimit } from 'express-rate-limit'

// Limits that keep a single request from sending an unbounded conversation.
export const MAX_MESSAGES = 50
export const MAX_MESSAGE_LENGTH = 8000
const ALLOWED_ROLES = new Set(['user', 'assistant'])

/** @typedef {{ role: 'user' | 'assistant', content: string }} ChatMessage */

/** An error with an HTTP status and a message that is safe to show to users. */
export class HttpError extends Error {
  /**
   * @param {number} status
   * @param {string} message
   */
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

/**
 * Accepts either { messages: [{ role, content }, ...] } (the whole conversation)
 * or the original { message: "..." } shape, and returns a clean messages array.
 * @param {any} body
 * @returns {ChatMessage[]}
 */
export function normaliseMessages(body) {
  if (Array.isArray(body?.messages)) {
    return body.messages
      .filter(/** @param {any} m */ (m) => m && ALLOWED_ROLES.has(m.role) && typeof m.content === 'string')
      .map(/** @param {any} m */ (m) => ({ role: m.role, content: m.content.trim() }))
      .filter(/** @param {ChatMessage} m */ (m) => m.content.length > 0)
  }
  if (typeof body?.message === 'string' && body.message.trim()) {
    return [{ role: 'user', content: body.message.trim() }]
  }
  return []
}

/**
 * @param {import('./config.js').Config} config
 * @param {ChatMessage[]} messages
 * @param {typeof fetch} fetchImpl
 * @returns {Promise<{ reply: ChatMessage, data: any }>}
 */
async function requestCompletion(config, messages, fetchImpl) {
  let response
  try {
    response = await fetchImpl(`${config.openaiBaseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: config.model,
        messages,
        max_completion_tokens: config.maxTokens,
      }),
      signal: AbortSignal.timeout(60_000),
    })
  } catch (error) {
    console.error('Could not reach OpenAI:', error instanceof Error ? error.message : error)
    throw new HttpError(502, 'Could not reach OpenAI. Try again in a moment.')
  }

  /** @type {any} */
  const data = await response.json().catch(() => null)

  if (!response.ok) {
    const detail = data?.error?.message || `OpenAI returned HTTP ${response.status}`
    console.error('OpenAI request failed:', response.status, detail)
    // Never forward auth problems as-is: tell the user the server is misconfigured instead.
    if (response.status === 401 || response.status === 403) {
      throw new HttpError(500, "The server's OpenAI API key was rejected.")
    }
    if (response.status === 429) {
      throw new HttpError(
        503,
        'OpenAI is rate limiting this server or the account is out of credit. Try again later.'
      )
    }
    throw new HttpError(502, detail)
  }

  const reply = data?.choices?.[0]?.message
  if (!reply?.content) throw new HttpError(502, 'OpenAI returned an empty reply.')
  return { reply: { role: 'assistant', content: reply.content }, data }
}

/**
 * @param {{ config: import('./config.js').Config, fetch?: typeof fetch }} options
 */
export function createApp({ config, fetch: fetchImpl = globalThis.fetch }) {
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', config.trustProxy)

  app.use(helmet())
  app.use(cors(config.corsOrigins.length ? { origin: config.corsOrigins } : undefined))
  app.use(express.json({ limit: '200kb' }))

  app.get('/health', (_req, res) => {
    res.json({ ok: true, model: config.model, keyConfigured: Boolean(config.apiKey) })
  })

  const limiter =
    config.rateLimitPerMinute > 0
      ? rateLimit({
          windowMs: 60_000,
          limit: config.rateLimitPerMinute,
          standardHeaders: 'draft-8',
          legacyHeaders: false,
          message: { error: 'Too many messages. Wait a minute and try again.' },
        })
      : /** @type {import('express').RequestHandler} */ ((_req, _res, next) => next())

  app.post('/completions', limiter, async (req, res) => {
    if (!config.apiKey) {
      throw new HttpError(
        500,
        'The server has no OpenAI API key. Set OPENAI_API_KEY in .env and restart the server.'
      )
    }

    const messages = normaliseMessages(req.body)
    if (messages.length === 0) throw new HttpError(400, 'Send a non-empty message.')
    if (messages.length > MAX_MESSAGES || messages.some((m) => m.content.length > MAX_MESSAGE_LENGTH)) {
      throw new HttpError(413, 'The conversation is too long. Start a new chat.')
    }
    if (messages[messages.length - 1].role !== 'user') {
      throw new HttpError(400, 'The last message must come from the user.')
    }

    const { reply, data } = await requestCompletion(config, messages, fetchImpl)
    // `choices` keeps the original response shape working for older clients.
    res.json({ message: reply, choices: data.choices, model: data.model })
  })

  if (config.staticDir) {
    app.use(express.static(config.staticDir, { index: 'index.html', maxAge: '1h' }))
  }

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' })
  })

  /** @type {import('express').ErrorRequestHandler} */
  const errorHandler = (error, _req, res, _next) => {
    if (error instanceof HttpError) {
      res.status(error.status).json({ error: error.message })
      return
    }
    // Errors from express.json(): malformed JSON or a body over the limit.
    if (error?.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'The request body is not valid JSON.' })
      return
    }
    if (error?.type === 'entity.too.large') {
      res.status(413).json({ error: 'The conversation is too long. Start a new chat.' })
      return
    }
    console.error('Unexpected server error:', error)
    res.status(500).json({ error: 'Something went wrong on the server.' })
  }
  app.use(errorHandler)

  return app
}
