import { useEffect, useRef, useState } from 'react'

const API_URL = (process.env.REACT_APP_API_URL || 'http://localhost:8000').replace(/\/$/, '')
const STORAGE_KEY = 'mark-gpt:chats'
const TITLE_LENGTH = 40

const createId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`

const loadChats = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY))
    return Array.isArray(saved) ? saved : []
  } catch {
    return []
  }
}

const makeTitle = (text) => (text.length > TITLE_LENGTH ? `${text.slice(0, TITLE_LENGTH)}…` : text)

const App = () => {
  const [chats, setChats] = useState(loadChats)
  const [currentChatId, setCurrentChatId] = useState(null)
  const [value, setValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)
  const feedEnd = useRef(null)
  const input = useRef(null)

  const currentChat = chats.find((chat) => chat.id === currentChatId) || null

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(chats))
    } catch {
      // Storage can be full or disabled (private mode); the app still works without it.
    }
  }, [chats])

  useEffect(() => {
    feedEnd.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [currentChat?.messages.length, isLoading])

  const appendMessage = (chatId, message) => {
    setChats((prev) =>
      prev.map((chat) => (chat.id === chatId ? { ...chat, messages: [...chat.messages, message] } : chat))
    )
  }

  const createNewChat = () => {
    setCurrentChatId(null)
    setValue('')
    setError(null)
    input.current?.focus()
  }

  const openChat = (chatId) => {
    setCurrentChatId(chatId)
    setValue('')
    setError(null)
  }

  const deleteChat = (chatId) => {
    setChats((prev) => prev.filter((chat) => chat.id !== chatId))
    if (chatId === currentChatId) setCurrentChatId(null)
  }

  const sendMessage = async (event) => {
    event.preventDefault()
    const text = value.trim()
    if (!text || isLoading) return

    const userMessage = { role: 'user', content: text }
    let chatId = currentChatId
    let history

    if (currentChat) {
      history = [...currentChat.messages, userMessage]
      appendMessage(chatId, userMessage)
    } else {
      chatId = createId()
      history = [userMessage]
      setChats((prev) => [{ id: chatId, title: makeTitle(text), messages: history }, ...prev])
      setCurrentChatId(chatId)
    }

    setValue('')
    setError(null)
    setIsLoading(true)

    try {
      const response = await fetch(`${API_URL}/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history }),
      })
      const data = await response.json().catch(() => null)
      const reply = data?.message || data?.choices?.[0]?.message

      if (!response.ok || !reply?.content) {
        throw new Error(data?.error || `The server answered with HTTP ${response.status}.`)
      }
      appendMessage(chatId, { role: 'assistant', content: reply.content })
    } catch (err) {
      const offline = err instanceof TypeError
      setError(offline ? `Could not reach the server at ${API_URL}. Is it running?` : err.message)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="app">
      <aside className="side-bar">
        <button type="button" className="new-chat" onClick={createNewChat}>
          + New chat
        </button>
        <nav className="history" aria-label="Previous chats">
          {chats.length === 0 && <p className="history-empty">No chats yet</p>}
          <ul>
            {chats.map((chat) => (
              <li key={chat.id} className={chat.id === currentChatId ? 'active' : undefined}>
                <button
                  type="button"
                  className="history-title"
                  onClick={() => openChat(chat.id)}
                  aria-current={chat.id === currentChatId ? 'page' : undefined}
                >
                  {chat.title}
                </button>
                <button
                  type="button"
                  className="history-delete"
                  onClick={() => deleteChat(chat.id)}
                  aria-label={`Delete chat: ${chat.title}`}
                  title="Delete chat"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <p className="credit">Made by Mark</p>
      </aside>

      <main className="main">
        {!currentChat && <h1>MarkGPT</h1>}
        <ul className="feed" aria-live="polite">
          {currentChat?.messages.map((chatMessage, index) => (
            <li key={index} className={`feed-item ${chatMessage.role}`}>
              <p className="role">{chatMessage.role === 'user' ? 'You' : 'MarkGPT'}</p>
              <p className="content">{chatMessage.content}</p>
            </li>
          ))}
          {isLoading && (
            <li className="feed-item assistant">
              <p className="role">MarkGPT</p>
              <p className="content typing">Thinking…</p>
            </li>
          )}
          <li ref={feedEnd} className="feed-end" aria-hidden="true" />
        </ul>

        <div className="bottom-section">
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <form className="input-container" onSubmit={sendMessage}>
            <label htmlFor="prompt" className="visually-hidden">
              Message MarkGPT
            </label>
            <input
              id="prompt"
              ref={input}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="Send a message"
              autoComplete="off"
              disabled={isLoading}
            />
            <button type="submit" id="submit" aria-label="Send message" disabled={isLoading || !value.trim()}>
              ➢
            </button>
          </form>
          <p className="info">
            Powered by the OpenAI API. MarkGPT is a demo that shows how to build an app on top of another
            company&apos;s API. Chats are saved only in this browser.
          </p>
        </div>
      </main>
    </div>
  )
}

export default App
