import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiClient, unwrap } from '../../api'
import type { Book, IngestResult } from '../../types'
import { bookKeys } from '../book/queries'
import { libraryKeys } from '../library/queries'

export type UploadHighlightsChoice = 'preserve' | 'reset'

export interface UploadBookVariables {
  file: File
  highlights?: UploadHighlightsChoice
}

export function useUploadBookMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      file,
      highlights,
    }: UploadBookVariables): Promise<IngestResult> => {
      return unwrap(
        await apiClient.POST('/books', {
          body: {
            file: file as unknown as string,
            ...(highlights ? { highlights } : {}),
          },
          bodySerializer: () => {
            const formData = new FormData()
            formData.append('file', file)
            if (highlights) {
              formData.append('highlights', highlights)
            }
            return formData
          },
        }),
      )
    },
    onSuccess: (result) => {
      queryClient.setQueryData<Book>(
        bookKeys.detail(result.book.id),
        result.book,
      )
      void queryClient.invalidateQueries({
        queryKey: bookKeys.annotations(result.book.id),
      })
      void queryClient.invalidateQueries({ queryKey: libraryKeys.all })
    },
  })
}
