import createClient from 'openapi-fetch'
import type { ApiError, paths } from '../types'

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ?? '/api/v1'
).replace(/\/+$/, '')

export const apiClient = createClient<paths>({
  baseUrl: API_BASE_URL,
  credentials: 'include',
})

export class ApiRequestError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiRequestError'
    this.status = status
  }
}

export function getApiErrorMessage(
  error: unknown,
  fallback = 'Request failed',
): string {
  if (
    typeof error === 'object' &&
    error !== null &&
    'error' in error &&
    typeof (error as ApiError).error === 'string' &&
    (error as ApiError).error.length > 0
  ) {
    return (error as ApiError).error
  }

  if (error instanceof Error && error.message.length > 0) {
    return error.message
  }

  return fallback
}

export function unwrap<TData>(result: {
  data?: TData
  error?: unknown
  response: Response
}): TData {
  if (result.error !== undefined || !result.response.ok) {
    const fallback = result.response.statusText || 'Request failed'
    throw new ApiRequestError(
      getApiErrorMessage(result.error, fallback),
      result.response.status,
    )
  }

  return result.data as TData
}
