import {
  useMutation,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query'
import { apiClient, unwrap } from '../../api'
import type {
  Book,
  IngestResult,
  PotentialDuplicateConflict,
} from '../../types'
import { bookKeys } from '../book/queries'
import { libraryKeys } from '../library/queries'
import {
  buildUploadFormData,
  isPotentialDuplicateConflict,
  type UploadBookVariables,
  type UploadHighlightsChoice,
} from './uploadUtils'

export type { UploadBookVariables, UploadHighlightsChoice }

export type UploadBookOutcome =
  | { status: 'ingested'; result: IngestResult }
  | { status: 'potential_duplicate'; conflict: PotentialDuplicateConflict }

export async function uploadBook({
  file,
  highlights,
  force,
}: UploadBookVariables): Promise<UploadBookOutcome> {
  const res = await apiClient.POST('/books', {
    body: {
      file: file as unknown as string,
      ...(highlights ? { highlights } : {}),
      ...(force ? { force } : {}),
    },
    bodySerializer: () => buildUploadFormData({ file, highlights, force }),
  })

  if (res.response.status === 409 && isPotentialDuplicateConflict(res.error)) {
    return { status: 'potential_duplicate', conflict: res.error }
  }

  return { status: 'ingested', result: unwrap(res) }
}

export function applyIngestResultToCache(
  queryClient: QueryClient,
  result: IngestResult,
): void {
  queryClient.setQueryData<Book>(bookKeys.detail(result.book.id), result.book)
  void queryClient.invalidateQueries({
    queryKey: bookKeys.annotations(result.book.id),
  })
  void queryClient.invalidateQueries({ queryKey: libraryKeys.all })
}

export function useUploadBookMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: uploadBook,
    onSuccess: (outcome) => {
      if (outcome.status === 'ingested') {
        applyIngestResultToCache(queryClient, outcome.result)
      }
    },
  })
}
