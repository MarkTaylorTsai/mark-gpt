import { useEffect, useRef, useState, type FormEvent } from 'react'
import { requestReply } from './lib/api'
import { createId, loadChats, makeTitle, saveChats, type Chat, type ChatMessage } from './lib/chats'

const App = () => {
  const [chats, setChats] = useState<Chat[]>(() => loadChats())
  const [currentChatId, setCurrentChatId] = useState<string | null>(null)
  const [value, setValue] = useState('')
  // The chat that is waiting for a reply, so "Thinking…" shows in the right one.
  const [pendingChatId, setPendingChatId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const feedEnd = useRef<HTMLLIElement>(null)
  const input = useRef<HTMLInputElement>(null)

  const currentChat = chats.find((chat) => chat.id === currentChatId) ?? null
  const isLoading = pendingChatId !== null
  const isThinkingHere = isLoading && pendingChatId === currentChatId

  useEffect(() => {
    saveChats(chats)
  }, [chats])

  useEffect(() => {
    feedEnd.current?.scrollIntoView?.({ behavior: 'smooth', block: 'end' })
  }, [currentChat?.messages.length, isThinkingHere])

  const appendMessage = (chatId: string, message: ChatMessage) => {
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

  const openChat = (chatId: string) => {
    setCurrentChatId(chatId)
    setValue('')
    setError(null)
  }

  const deleteChat = (chatId: string) => {
    setChats((prev) => prev.filter((chat) => chat.id !== chatId))
    if (chatId === currentChatId) setCurrentChatId(null)
  }

  const sendMessage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const text = value.trim()
    if (!text || isLoading) return

    const userMessage: ChatMessage = { role: 'user', content: text }
    let chatId: string
    let history: ChatMessage[]

    if (currentChat) {
      chatId = currentChat.id
      history = [...currentChat.messages, userMessage]
      appendMessage(chatId, userMessage)
    } else {
      chatId = createId()
      history = [userMessage]
      const newChat: Chat = { id: chatId, title: makeTitle(text), messages: history }
      setChats((prev) => [newChat, ...prev])
      setCurrentChatId(chatId)
    }

    setValue('')
    setError(null)
    setPendingChatId(chatId)

    try {
      const reply = await requestReply(history)
      appendMessage(chatId, { role: 'assistant', content: reply })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setPendingChatId(null)
      input.current?.focus()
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
                  disabled={chat.id === pendingChatId}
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
          {isThinkingHere && (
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
              maxLength={8000}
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
