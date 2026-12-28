import { QueryClient } from '@tanstack/react-query'
import { ApiRequestError } from './api'

const NON_RETRYABLE_STATUSES = new Set([400, 401, 403, 404])

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: (failureCount, error) => {
          if (
            error instanceof ApiRequestError &&
            NON_RETRYABLE_STATUSES.has(error.status)
          ) {
            return false
          }
          return failureCount < 2
        },
      },
    },
  })
}

export const queryClient = createQueryClient()
