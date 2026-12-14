export type Role = 'user' | 'assistant'

export interface ChatMessage {
  role: Role
  content: string
}

export interface Chat {
  id: string
  title: string
  messages: ChatMessage[]
}

export const STORAGE_KEY = 'mark-gpt:chats'
export const TITLE_LENGTH = 40

export const createId = (): string => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`

export const makeTitle = (text: string): string => {
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean.length > TITLE_LENGTH ? `${clean.slice(0, TITLE_LENGTH)}…` : clean
}

const isMessage = (value: unknown): value is ChatMessage => {
  const m = value as ChatMessage
  return !!m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string'
}

const isChat = (value: unknown): value is Chat => {
  const c = value as Chat
  return (
    !!c &&
    typeof c.id === 'string' &&
    typeof c.title === 'string' &&
    Array.isArray(c.messages) &&
    c.messages.every(isMessage)
  )
}

/** Reads saved chats, ignoring anything malformed (old versions, manual edits). */
export const loadChats = (storage: Pick<Storage, 'getItem'> = localStorage): Chat[] => {
  try {
    const saved: unknown = JSON.parse(storage.getItem(STORAGE_KEY) ?? '[]')
    return Array.isArray(saved) ? saved.filter(isChat) : []
  } catch {
    return []
  }
}

export const saveChats = (chats: Chat[], storage: Pick<Storage, 'setItem'> = localStorage): void => {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(chats))
  } catch {
    // Storage can be full or disabled (private mode); the app still works without it.
  }
}
