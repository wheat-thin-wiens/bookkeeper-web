import {
  queryOptions,
  useInfiniteQuery,
  useQueries,
  useQuery,
} from '@tanstack/react-query'
import { apiClient, unwrap } from '../../api'
import type {
  Book,
  ListBooksResult,
  ReadingListItem,
  ReadingProgress,
} from '../../types'
import { bookDetailQueryOptions, readingListQueryOptions } from '../book/queries'
import { readerKeys } from '../reader/queries'

export const libraryKeys = {
  all: ['library'] as const,
  books: (params?: { limit?: number; offset?: number }) =>
    [...libraryKeys.all, 'books', params ?? {}] as const,
  allBooks: (limit: number) =>
    [...libraryKeys.all, 'all-books', { limit }] as const,
}

export function booksListQueryOptions(params?: {
  limit?: number
  offset?: number
}) {
  const limit = params?.limit ?? 24
  const offset = params?.offset ?? 0

  return queryOptions({
    queryKey: libraryKeys.books({ limit, offset }),
    queryFn: async (): Promise<ListBooksResult> => {
      return unwrap(
        await apiClient.GET('/books', {
          params: { query: { limit, offset } },
        }),
      )
    },
  })
}

export function readingProgressListQueryOptions(params?: {
  limit?: number
  offset?: number
}) {
  const limit = params?.limit ?? 20
  const offset = params?.offset ?? 0

  return queryOptions({
    queryKey: readerKeys.list({ limit, offset }),
    queryFn: async (): Promise<ReadingProgress[]> => {
      const result = unwrap(
        await apiClient.GET('/reading/progress', {
          params: { query: { limit, offset } },
        }),
      )
      return result.items
    },
  })
}

const READING_PROGRESS_PAGE_SIZE = 100
const MAX_READING_PROGRESS_PAGES = 50
const EMPTY_READ_BOOK_IDS: ReadonlySet<string> = new Set()

export function allReadingProgressQueryOptions() {
  return queryOptions({
    queryKey: [...readerKeys.all, 'list', 'all'] as const,
    queryFn: async (): Promise<ReadingProgress[]> => {
      const items: ReadingProgress[] = []
      for (let page = 0; page < MAX_READING_PROGRESS_PAGES; page += 1) {
        const offset = page * READING_PROGRESS_PAGE_SIZE
        const result = unwrap(
          await apiClient.GET('/reading/progress', {
            params: {
              query: { limit: READING_PROGRESS_PAGE_SIZE, offset },
            },
          }),
        )
        items.push(...result.items)
        if (result.items.length < READING_PROGRESS_PAGE_SIZE) {
          break
        }
      }
      return items
    },
  })
}

export function getReadBookIds(
  entries: readonly ReadingProgress[],
): ReadonlySet<string> {
  const ids = new Set<string>()
  for (const entry of entries) {
    if (entry.status === 'finished') {
      ids.add(entry.book_id)
    }
  }
  return ids
}

export function useReadBookIds(): ReadonlySet<string> {
  const query = useQuery({
    ...allReadingProgressQueryOptions(),
    select: getReadBookIds,
  })
  return query.data ?? EMPTY_READ_BOOK_IDS
}

export function sortBooksByRecentlyAdded(books: readonly Book[]): Book[] {
  return [...books].sort(
    (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at),
  )
}

export function sortReadingListByDateAdded(
  items: readonly ReadingListItem[],
): ReadingListItem[] {
  return [...items].sort(
    (a, b) => Date.parse(b.added_at) - Date.parse(a.added_at),
  )
}

export function useRecentlyAddedBooks(limit = 20) {
  return useQuery({
    ...booksListQueryOptions({ limit, offset: 0 }),
    select: (data) => ({
      ...data,
      items: sortBooksByRecentlyAdded(data.items),
    }),
  })
}

export function useLibraryBooks(pageSize = 48) {
  return useInfiniteQuery({
    queryKey: libraryKeys.allBooks(pageSize),
    initialPageParam: 0,
    queryFn: async ({ pageParam }): Promise<ListBooksResult> => {
      return unwrap(
        await apiClient.GET('/books', {
          params: { query: { limit: pageSize, offset: pageParam } },
        }),
      )
    },
    getNextPageParam: (lastPage) => {
      const nextOffset = lastPage.offset + lastPage.items.length
      if (lastPage.items.length === 0 || nextOffset >= lastPage.total) {
        return undefined
      }
      return nextOffset
    },
  })
}

export function useContinueReadingBooks(limit = 20) {
  const progressQuery = useQuery({
    ...readingProgressListQueryOptions({ limit, offset: 0 }),
    select: (items) => items.filter((item) => item.status === 'reading'),
  })

  const activeEntries = progressQuery.data ?? []

  const bookQueries = useQueries({
    queries: activeEntries.map((entry) => bookDetailQueryOptions(entry.book_id)),
  })

  const books: Book[] = []
  const progressByBookId = new Map<string, number>()

  activeEntries.forEach((entry, index) => {
    const book = bookQueries[index]?.data
    if (book) {
      books.push(book)
      progressByBookId.set(book.id, entry.progress)
    }
  })

  const isBooksPending =
    activeEntries.length > 0 &&
    books.length === 0 &&
    bookQueries.some((q) => q.isPending)

  return {
    books,
    progressByBookId,
    isPending: progressQuery.isPending || isBooksPending,
    error: progressQuery.error,
    refetch: progressQuery.refetch,
  }
}

export function useReadingListBooks() {
  const listQuery = useQuery({
    ...readingListQueryOptions(),
    select: sortReadingListByDateAdded,
  })

  const entries = listQuery.data ?? []

  const missingBookQueries = useQueries({
    queries: entries.map((entry) => ({
      ...bookDetailQueryOptions(entry.book_id),
      enabled: !entry.book,
    })),
  })

  const books: Book[] = []
  entries.forEach((entry, index) => {
    const book = entry.book ?? missingBookQueries[index]?.data
    if (book) {
      books.push(book)
    }
  })

  const isBooksPending =
    entries.length > 0 &&
    books.length === 0 &&
    missingBookQueries.some((q) => q.isPending)

  return {
    books,
    isPending: listQuery.isPending || isBooksPending,
    error: listQuery.error,
    refetch: listQuery.refetch,
  }
}
