import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useCallback, useEffect, useRef } from 'react'
import { apiClient, unwrap } from '../../api'
import type {
  Annotation,
  CreateAnnotationInput,
  ReadingProgress,
  UpsertReadingProgressInput,
} from '../../types'
import { bookKeys } from '../book/queries'

export const readerKeys = {
  all: ['reading'] as const,
  list: (params?: { limit?: number; offset?: number }) =>
    [...readerKeys.all, 'list', params ?? {}] as const,
  progress: (bookId: string) => [...readerKeys.all, 'progress', bookId] as const,
}

export function readingProgressQueryOptions(bookId: string) {
  return queryOptions({
    queryKey: readerKeys.progress(bookId),
    queryFn: async (): Promise<ReadingProgress | null> => {
      const result = await apiClient.GET('/books/{id}/progress', {
        params: { path: { id: bookId } },
      })
      if (result.response.status === 404) {
        return null
      }
      return unwrap(result)
    },
  })
}

export function useReadingProgress(bookId: string) {
  return useQuery(readingProgressQueryOptions(bookId))
}

export function useUpsertReadingProgressMutation(bookId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (
      body: UpsertReadingProgressInput,
    ): Promise<ReadingProgress> => {
      return unwrap(
        await apiClient.PUT('/books/{id}/progress', {
          params: { path: { id: bookId } },
          body,
        }),
      )
    },
    onSuccess: (saved) => {
      queryClient.setQueryData<ReadingProgress | null>(
        readerKeys.progress(bookId),
        saved,
      )
      void queryClient.invalidateQueries({
        queryKey: [...readerKeys.all, 'list'],
      })
    },
  })
}

export function useDebouncedProgressSync(bookId: string, delayMs = 1200) {
  const mutation = useUpsertReadingProgressMutation(bookId)
  const mutateRef = useRef(mutation.mutate)
  const timerRef = useRef<number | null>(null)
  const latestPayloadRef = useRef<UpsertReadingProgressInput | null>(null)

  useEffect(() => {
    mutateRef.current = mutation.mutate
  }, [mutation.mutate])

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
        timerRef.current = null
        if (latestPayloadRef.current) {
          mutateRef.current(latestPayloadRef.current)
        }
      }
    }
  }, [])

  const scheduleSync = useCallback(
    (payload: UpsertReadingProgressInput) => {
      latestPayloadRef.current = payload
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
      }
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null
        if (latestPayloadRef.current) {
          mutateRef.current(latestPayloadRef.current)
        }
      }, delayMs)
    },
    [delayMs],
  )

  return {
    scheduleSync,
    isSaving: mutation.isPending,
    saveError: mutation.error,
  }
}

export function useCreateAnnotationMutation(bookId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (body: CreateAnnotationInput): Promise<Annotation> => {
      return unwrap(
        await apiClient.POST('/books/{id}/annotations', {
          params: { path: { id: bookId } },
          body,
        }),
      )
    },
    onSuccess: (created) => {
      queryClient.setQueryData<Annotation[]>(
        bookKeys.annotations(bookId),
        (prev) => (prev ? [...prev, created] : [created]),
      )
    },
  })
}
