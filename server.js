require('dotenv').config()
const express = require('express')
const cors = require('cors')

const PORT = Number(process.env.PORT) || 8000
// OPENAI_API_KEY is the preferred name; API_KEY is kept for older .env files.
const API_KEY = process.env.OPENAI_API_KEY || process.env.API_KEY
const MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini'
const MAX_TOKENS = Number(process.env.OPENAI_MAX_TOKENS) || 1000
const OPENAI_URL = 'https://api.openai.com/v1/chat/completions'

// Limits that keep a single request from sending an unbounded conversation.
const MAX_MESSAGES = 50
const MAX_MESSAGE_LENGTH = 8000
const ALLOWED_ROLES = new Set(['user', 'assistant'])

const app = express()
app.use(express.json({ limit: '200kb' }))

const allowedOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)
app.use(cors(allowedOrigins.length ? { origin: allowedOrigins } : undefined))

// Accepts either { messages: [{ role, content }, ...] } (the whole conversation)
// or the original { message: "..." } shape, and returns a clean messages array.
const normaliseMessages = (body) => {
  if (Array.isArray(body?.messages)) {
    return body.messages
      .filter((m) => m && ALLOWED_ROLES.has(m.role) && typeof m.content === 'string')
      .map((m) => ({ role: m.role, content: m.content.trim() }))
      .filter((m) => m.content.length > 0)
  }
  if (typeof body?.message === 'string' && body.message.trim()) {
    return [{ role: 'user', content: body.message.trim() }]
  }
  return []
}

app.get('/health', (req, res) => {
  res.json({ ok: true, model: MODEL, keyConfigured: Boolean(API_KEY) })
})

app.post('/completions', async (req, res) => {
  if (!API_KEY) {
    return res.status(500).json({
      error: 'The server has no OpenAI API key. Set OPENAI_API_KEY in .env and restart the server.',
    })
  }

  const messages = normaliseMessages(req.body)
  if (messages.length === 0) {
    return res.status(400).json({ error: 'Send a non-empty message.' })
  }
  if (messages.length > MAX_MESSAGES || messages.some((m) => m.content.length > MAX_MESSAGE_LENGTH)) {
    return res.status(413).json({ error: 'The conversation is too long. Start a new chat.' })
  }

  try {
    const response = await fetch(OPENAI_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: MODEL,
        messages,
        max_completion_tokens: MAX_TOKENS,
      }),
    })

    const data = await response.json().catch(() => null)

    if (!response.ok) {
      const detail = data?.error?.message || `OpenAI returned HTTP ${response.status}`
      console.error('OpenAI request failed:', detail)
      // Never forward auth problems as-is: tell the user the server is misconfigured instead.
      if (response.status === 401) {
        return res.status(500).json({ error: "The server's OpenAI API key was rejected." })
      }
      return res.status(502).json({ error: detail })
    }

    const reply = data?.choices?.[0]?.message
    if (!reply?.content) {
      return res.status(502).json({ error: 'OpenAI returned an empty reply.' })
    }

    // `choices` keeps the original response shape working for older clients.
    return res.json({
      message: { role: reply.role || 'assistant', content: reply.content },
      choices: data.choices,
      model: data.model,
    })
  } catch (error) {
    console.error('Could not reach OpenAI:', error)
    return res.status(502).json({ error: 'Could not reach OpenAI. Try again in a moment.' })
  }
})

app.listen(PORT, () => {
  console.log(`MarkGPT server is running on http://localhost:${PORT} (model: ${MODEL})`)
  if (!API_KEY) {
    console.warn('Warning: OPENAI_API_KEY is not set. Requests will fail until you add it to .env.')
  }
})
