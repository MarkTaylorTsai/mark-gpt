import { describe, expect, it } from 'vitest'
import { loadChats, makeTitle, saveChats, STORAGE_KEY, TITLE_LENGTH } from './chats'

describe('makeTitle', () => {
  it('keeps short titles and shortens long ones', () => {
    expect(makeTitle('  Plan   my week ')).toBe('Plan my week')
    const long = 'x'.repeat(TITLE_LENGTH + 5)
    expect(makeTitle(long)).toBe(`${'x'.repeat(TITLE_LENGTH)}…`)
  })
})

describe('loadChats / saveChats', () => {
  it('round-trips chats through storage', () => {
    const chats = [{ id: '1', title: 'Hi', messages: [{ role: 'user' as const, content: 'Hi' }] }]
    saveChats(chats)
    expect(loadChats()).toEqual(chats)
  })

  it('ignores broken or malformed data', () => {
    localStorage.setItem(STORAGE_KEY, '{not json')
    expect(loadChats()).toEqual([])
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([
        { id: '1', title: 'ok', messages: [] },
        { id: 2 },
        { id: '3', title: 'x', messages: [{}] },
      ])
    )
    expect(loadChats()).toEqual([{ id: '1', title: 'ok', messages: [] }])
  })

  it('does not throw when storage is unavailable', () => {
    const broken = {
      setItem: () => {
        throw new Error('QuotaExceeded')
      },
    }
    expect(() => saveChats([], broken)).not.toThrow()
  })
})
