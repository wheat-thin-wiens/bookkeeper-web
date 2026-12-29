import { describe, expect, it } from 'vitest'
import type { Book, ReadingListItem, ReadingProgress } from '../../types'
import {
  getReadBookIds,
  sortBooksByRecentlyAdded,
  sortReadingListByDateAdded,
} from './queries'

function makeBook(id: string, createdAt: string): Book {
  return {
    id,
    title: `Book ${id}`,
    sort_title: `Book ${id}`,
    has_cover: false,
    authors: [],
    tags: [],
    files: [],
    created_at: createdAt,
    updated_at: createdAt,
  }
}

describe('sortBooksByRecentlyAdded', () => {
  it('orders books newest first by created_at without mutating input', () => {
    const oldest = makeBook('1', '2025-01-01T00:00:00Z')
    const newest = makeBook('2', '2025-06-15T12:00:00Z')
    const middle = makeBook('3', '2025-03-10T08:30:00Z')
    const input = [oldest, newest, middle]

    const sorted = sortBooksByRecentlyAdded(input)

    expect(sorted.map((b) => b.id)).toEqual(['2', '3', '1'])
    expect(input.map((b) => b.id)).toEqual(['1', '2', '3'])
  })
})

describe('sortReadingListByDateAdded', () => {
  it('orders reading list items newest added_at first without mutating input', () => {
    const items: ReadingListItem[] = [
      { book_id: 'a', position: 0, added_at: '2026-01-01T10:00:00Z' },
      { book_id: 'b', position: 1, added_at: '2026-03-15T10:00:00Z' },
      { book_id: 'c', position: 2, added_at: '2026-02-10T10:00:00Z' },
    ]

    const sorted = sortReadingListByDateAdded(items)

    expect(sorted.map((item) => item.book_id)).toEqual(['b', 'c', 'a'])
    expect(items.map((item) => item.book_id)).toEqual(['a', 'b', 'c'])
  })
})

describe('getReadBookIds', () => {
  it('returns only book IDs whose reading status is finished', () => {
    const entries: ReadingProgress[] = [
      {
        user_id: 'u1',
        book_id: 'book-finished-1',
        location: '',
        progress: 1,
        status: 'finished',
        updated_at: '2026-03-01T00:00:00Z',
      },
      {
        user_id: 'u1',
        book_id: 'book-reading',
        location: 'cfi',
        progress: 0.45,
        status: 'reading',
        updated_at: '2026-03-02T00:00:00Z',
      },
      {
        user_id: 'u1',
        book_id: 'book-unread',
        location: '',
        progress: 0,
        status: 'unread',
        updated_at: '2026-03-03T00:00:00Z',
      },
      {
        user_id: 'u1',
        book_id: 'book-finished-2',
        location: '',
        progress: 1,
        status: 'finished',
        finished_at: '2026-03-04T00:00:00Z',
        updated_at: '2026-03-04T00:00:00Z',
      },
    ]

    const ids = getReadBookIds(entries)

    expect(Array.from(ids)).toEqual(['book-finished-1', 'book-finished-2'])
    expect(ids.has('book-reading')).toBe(false)
    expect(ids.has('book-unread')).toBe(false)
  })
})
