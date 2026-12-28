import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { apiClient, unwrap } from '../../api'
import type {
  Annotation,
  Book,
  CreateShelfInput,
  ImportPDFResult,
  MetadataSearchResult,
  ReadingListItem,
  Shelf,
  ShelfDetail,
  UpdateBookInput,
} from '../../types'
import { libraryKeys } from '../library/queries'

export const bookKeys = {
  all: ['books'] as const,
  detail: (bookId: string) => [...bookKeys.all, bookId] as const,
  annotations: (bookId: string) =>
    [...bookKeys.all, bookId, 'annotations'] as const,
  shelves: (bookId: string) => [...bookKeys.all, bookId, 'shelves'] as const,
  suggestions: (bookId: string) =>
    [...bookKeys.all, bookId, 'metadata-suggestions'] as const,
}

export const shelfKeys = {
  all: ['shelves'] as const,
  detail: (shelfId: string) => [...shelfKeys.all, shelfId] as const,
}

export const readingListKeys = {
  all: ['reading-list'] as const,
}

export function bookDetailQueryOptions(bookId: string) {
  return queryOptions({
    queryKey: bookKeys.detail(bookId),
    queryFn: async (): Promise<Book> => {
      return unwrap(
        await apiClient.GET('/books/{id}', {
          params: { path: { id: bookId } },
        }),
      )
    },
  })
}

export function bookMetadataSuggestionsQueryOptions(bookId: string) {
  return queryOptions({
    queryKey: bookKeys.suggestions(bookId),
    queryFn: async (): Promise<MetadataSearchResult> => {
      return unwrap(
        await apiClient.GET('/books/{id}/metadata/suggestions', {
          params: { path: { id: bookId } },
        }),
      )
    },
    staleTime: 5 * 60_000,
  })
}

export function bookAnnotationsQueryOptions(bookId: string) {
  return queryOptions({
    queryKey: bookKeys.annotations(bookId),
    queryFn: async (): Promise<Annotation[]> => {
      const result = unwrap(
        await apiClient.GET('/books/{id}/annotations', {
          params: { path: { id: bookId } },
        }),
      )
      return result.items
    },
  })
}

export function useBook(bookId: string) {
  return useQuery(bookDetailQueryOptions(bookId))
}

export function useBookAnnotations(bookId: string) {
  return useQuery(bookAnnotationsQueryOptions(bookId))
}

export function useImportPdfHighlightsMutation(bookId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (): Promise<ImportPDFResult> => {
      return unwrap(
        await apiClient.POST('/books/{id}/annotations/import-pdf', {
          params: { path: { id: bookId } },
        }),
      )
    },
    onSuccess: (result) => {
      queryClient.setQueryData<Annotation[]>(
        bookKeys.annotations(bookId),
        result.items,
      )
    },
  })
}

export function useDeleteAllAnnotationsMutation(bookId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (): Promise<void> => {
      unwrap(
        await apiClient.DELETE('/books/{id}/annotations', {
          params: { path: { id: bookId } },
        }),
      )
    },
    onSuccess: () => {
      queryClient.setQueryData<Annotation[]>(bookKeys.annotations(bookId), [])
    },
  })
}

export function readingListQueryOptions() {
  return queryOptions({
    queryKey: readingListKeys.all,
    queryFn: async (): Promise<ReadingListItem[]> => {
      const result = unwrap(await apiClient.GET('/reading/list'))
      return result.items
    },
  })
}

export function useReadingList() {
  return useQuery(readingListQueryOptions())
}

export function useAddToReadingListMutation(bookId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (): Promise<ReadingListItem> => {
      return unwrap(
        await apiClient.PUT('/reading/list/{bookId}', {
          params: { path: { bookId } },
        }),
      )
    },
    onSuccess: (created) => {
      queryClient.setQueryData<ReadingListItem[]>(
        readingListKeys.all,
        (prev) => {
          if (!prev) {
            return [created]
          }
          if (prev.some((item) => item.book_id === created.book_id)) {
            return prev
          }
          return [...prev, created]
        },
      )
      void queryClient.invalidateQueries({ queryKey: readingListKeys.all })
    },
  })
}

export function useRemoveFromReadingListMutation(bookId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (): Promise<void> => {
      unwrap(
        await apiClient.DELETE('/reading/list/{bookId}', {
          params: { path: { bookId } },
        }),
      )
    },
    onSuccess: () => {
      queryClient.setQueryData<ReadingListItem[]>(
        readingListKeys.all,
        (prev) =>
          prev ? prev.filter((item) => item.book_id !== bookId) : undefined,
      )
    },
  })
}

export function shelvesListQueryOptions() {
  return queryOptions({
    queryKey: shelfKeys.all,
    queryFn: async (): Promise<Shelf[]> => {
      const result = unwrap(await apiClient.GET('/shelves'))
      return result.items
    },
  })
}

export function shelfDetailQueryOptions(shelfId: string) {
  return queryOptions({
    queryKey: shelfKeys.detail(shelfId),
    queryFn: async (): Promise<ShelfDetail> => {
      return unwrap(
        await apiClient.GET('/shelves/{id}', {
          params: { path: { id: shelfId } },
        }),
      )
    },
  })
}

export function bookShelvesQueryOptions(bookId: string) {
  return queryOptions({
    queryKey: bookKeys.shelves(bookId),
    queryFn: async (): Promise<Shelf[]> => {
      const result = unwrap(
        await apiClient.GET('/books/{id}/shelves', {
          params: { path: { id: bookId } },
        }),
      )
      return result.items
    },
  })
}

export function useShelves() {
  return useQuery(shelvesListQueryOptions())
}

export function useShelfDetail(shelfId: string) {
  return useQuery(shelfDetailQueryOptions(shelfId))
}

export function useBookShelves(bookId: string) {
  return useQuery(bookShelvesQueryOptions(bookId))
}

export function useCreateShelfMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (body: CreateShelfInput): Promise<Shelf> => {
      return unwrap(await apiClient.POST('/shelves', { body }))
    },
    onSuccess: (created) => {
      queryClient.setQueryData<Shelf[]>(shelfKeys.all, (prev) =>
        prev ? [...prev, created] : [created],
      )
      void queryClient.invalidateQueries({ queryKey: shelfKeys.all })
    },
  })
}

export function useAddBookToShelfMutation(bookId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (shelfId: string): Promise<void> => {
      unwrap(
        await apiClient.PUT('/shelves/{id}/books/{bookId}', {
          params: { path: { id: shelfId, bookId } },
        }),
      )
    },
    onSuccess: (_data, shelfId) => {
      void queryClient.invalidateQueries({ queryKey: bookKeys.shelves(bookId) })
      void queryClient.invalidateQueries({ queryKey: shelfKeys.all })
      void queryClient.invalidateQueries({
        queryKey: shelfKeys.detail(shelfId),
      })
    },
  })
}

export function useRemoveBookFromShelfMutation(bookId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (shelfId: string): Promise<void> => {
      unwrap(
        await apiClient.DELETE('/shelves/{id}/books/{bookId}', {
          params: { path: { id: shelfId, bookId } },
        }),
      )
    },
    onSuccess: (_data, shelfId) => {
      void queryClient.invalidateQueries({ queryKey: bookKeys.shelves(bookId) })
      void queryClient.invalidateQueries({ queryKey: shelfKeys.all })
      void queryClient.invalidateQueries({
        queryKey: shelfKeys.detail(shelfId),
      })
    },
  })
}

export function useBookMetadataSuggestions(bookId: string, enabled: boolean) {
  return useQuery({
    ...bookMetadataSuggestionsQueryOptions(bookId),
    enabled,
  })
}

export function useUpdateBookMutation(bookId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (body: UpdateBookInput): Promise<Book> => {
      return unwrap(
        await apiClient.PATCH('/books/{id}', {
          params: { path: { id: bookId } },
          body,
        }),
      )
    },
    onSuccess: (updatedBook) => {
      queryClient.setQueryData<Book>(bookKeys.detail(bookId), updatedBook)
      void queryClient.invalidateQueries({ queryKey: libraryKeys.all })
    },
  })
}

export function useSetBookCoverFromUrlMutation(bookId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (coverUrl: string): Promise<Book> => {
      return unwrap(
        await apiClient.PUT('/books/{id}/cover', {
          params: { path: { id: bookId } },
          body: { cover_url: coverUrl },
        }),
      )
    },
    onSuccess: (updatedBook) => {
      queryClient.setQueryData<Book>(bookKeys.detail(bookId), updatedBook)
      void queryClient.invalidateQueries({ queryKey: libraryKeys.all })
    },
  })
}

export function useSetBookCoverFromFileMutation(bookId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (file: File): Promise<Book> => {
      return unwrap(
        await apiClient.PUT('/books/{id}/cover', {
          params: { path: { id: bookId } },
          body: { file: file as unknown as string },
          bodySerializer: () => {
            const formData = new FormData()
            formData.append('file', file)
            return formData
          },
        }),
      )
    },
    onSuccess: (updatedBook) => {
      queryClient.setQueryData<Book>(bookKeys.detail(bookId), updatedBook)
      void queryClient.invalidateQueries({ queryKey: libraryKeys.all })
    },
  })
}

export function useDeleteBookMutation(bookId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (): Promise<void> => {
      unwrap(
        await apiClient.DELETE('/books/{id}', {
          params: { path: { id: bookId } },
        }),
      )
    },
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: bookKeys.detail(bookId) })
      void queryClient.invalidateQueries({ queryKey: libraryKeys.all })
      void queryClient.invalidateQueries({ queryKey: readingListKeys.all })
      void queryClient.invalidateQueries({ queryKey: shelfKeys.all })
    },
  })
}
