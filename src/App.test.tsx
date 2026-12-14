import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import App from './App'
import { STORAGE_KEY } from './lib/chats'

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

describe('App', () => {
  it('sends the conversation, shows the reply and saves the chat', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(jsonResponse({ message: { role: 'assistant', content: 'Hi there!' } }))
      .mockResolvedValueOnce(jsonResponse({ message: { role: 'assistant', content: 'Your name is Mark.' } }))
    const user = userEvent.setup()
    render(<App />)

    await user.type(screen.getByLabelText('Message MarkGPT'), 'Hello, I am Mark{Enter}')
    expect(await screen.findByText('Hi there!')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Message MarkGPT'), 'What is my name?{Enter}')
    expect(await screen.findByText('Your name is Mark.')).toBeInTheDocument()

    const secondBody = JSON.parse(fetchMock.mock.calls[1][1]?.body as string)
    expect(secondBody.messages).toEqual([
      { role: 'user', content: 'Hello, I am Mark' },
      { role: 'assistant', content: 'Hi there!' },
      { role: 'user', content: 'What is my name?' },
    ])

    expect(screen.getByRole('button', { name: 'Hello, I am Mark' })).toBeInTheDocument()
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    expect(saved[0].messages).toHaveLength(4)
  })

  it('shows the server error and keeps the message', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      jsonResponse({ error: 'The server has no key.' }, 500)
    )
    const user = userEvent.setup()
    render(<App />)

    await user.type(screen.getByLabelText('Message MarkGPT'), 'Hi{Enter}')
    expect(await screen.findByRole('alert')).toHaveTextContent('The server has no key.')
    expect(screen.getByText('Hi', { selector: '.content' })).toBeInTheDocument()
  })

  it('explains when the server cannot be reached', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('Failed to fetch'))
    const user = userEvent.setup()
    render(<App />)

    await user.type(screen.getByLabelText('Message MarkGPT'), 'Hi{Enter}')
    expect(await screen.findByRole('alert')).toHaveTextContent(/Could not reach the server/)
  })

  it('restores saved chats and deletes them', async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([
        { id: 'a', title: 'Old chat', messages: [{ role: 'user', content: 'Earlier question' }] },
      ])
    )
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: 'Old chat' }))
    expect(screen.getByText('Earlier question')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Delete chat: Old chat' }))
    expect(screen.queryByRole('button', { name: 'Old chat' })).not.toBeInTheDocument()
    expect(screen.getByText('No chats yet')).toBeInTheDocument()
  })

  it('does not send empty messages', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch')
    const user = userEvent.setup()
    render(<App />)
    await user.type(screen.getByLabelText('Message MarkGPT'), '   {Enter}')
    expect(fetchMock).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Send message' })).toBeDisabled()
  })
})
