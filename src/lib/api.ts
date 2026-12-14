import type { ChatMessage } from './chats'

export const API_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '')

export class ChatError extends Error {}

interface CompletionResponse {
  message?: ChatMessage
  choices?: { message?: ChatMessage }[]
  error?: string
}

/** Sends the whole conversation to the server and returns the assistant's reply text. */
export async function requestReply(
  messages: ChatMessage[],
  fetchImpl: typeof fetch = fetch,
  signal?: AbortSignal
): Promise<string> {
  let response: Response
  try {
    response = await fetchImpl(`${API_URL}/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages }),
      signal,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ChatError(`Could not reach the server${API_URL ? ` at ${API_URL}` : ''}. Is it running?`)
  }

  const data = (await response.json().catch(() => null)) as CompletionResponse | null
  const reply = data?.message ?? data?.choices?.[0]?.message
  if (!response.ok || !reply?.content) {
    throw new ChatError(data?.error || `The server answered with HTTP ${response.status}.`)
  }
  return reply.content
}
