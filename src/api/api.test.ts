import { describe, expect, it } from 'vitest'
import {
  API_BASE_URL,
  ApiRequestError,
  getApiErrorMessage,
  getBookCoverUrl,
  getBookFileUrl,
  resolveApiBaseUrl,
  unwrap,
} from './index'

describe('resolveApiBaseUrl', () => {
  it('defaults to /api/v1 when unset or empty', () => {
    expect(resolveApiBaseUrl(undefined)).toBe('/api/v1')
    expect(resolveApiBaseUrl('')).toBe('/api/v1')
    expect(resolveApiBaseUrl('   ')).toBe('/api/v1')
    expect(resolveApiBaseUrl('/')).toBe('/api/v1')
    expect(API_BASE_URL).toBe('/api/v1')
  })

  it('strips trailing slashes from custom base URLs', () => {
    expect(resolveApiBaseUrl('/api/v1/')).toBe('/api/v1')
    expect(resolveApiBaseUrl('https://books.example.com/api/v1///')).toBe(
      'https://books.example.com/api/v1',
    )
  })
})

describe('book asset URL helpers', () => {
  it('builds book cover URLs', () => {
    expect(getBookCoverUrl('abc-123')).toBe('/api/v1/books/abc-123/cover')
    expect(getBookCoverUrl('abc-123', { cacheBust: '2026-01-01' })).toBe(
      '/api/v1/books/abc-123/cover?v=2026-01-01',
    )
  })

  it('encodes special characters in book and file IDs', () => {
    expect(getBookCoverUrl('id/with space')).toBe(
      '/api/v1/books/id%2Fwith%20space/cover',
    )
    expect(getBookFileUrl('book 1', 'file/2')).toBe(
      '/api/v1/books/book%201/files/file%2F2',
    )
  })

  it('builds book file URLs with and without download flag', () => {
    expect(getBookFileUrl('book-1', 'file-2')).toBe(
      '/api/v1/books/book-1/files/file-2',
    )
    expect(getBookFileUrl('book-1', 'file-2', { download: false })).toBe(
      '/api/v1/books/book-1/files/file-2',
    )
    expect(getBookFileUrl('book-1', 'file-2', { download: true })).toBe(
      '/api/v1/books/book-1/files/file-2?download=true',
    )
  })
})

describe('unwrap and error helpers', () => {
  it('returns data on a successful response', () => {
    const data = { needs_setup: false }
    const response = new Response(JSON.stringify(data), { status: 200 })

    expect(unwrap({ data, response })).toEqual(data)
  })

  it('throws ApiRequestError with server error message', () => {
    const response = new Response(null, { status: 404, statusText: 'Not Found' })

    expect(() =>
      unwrap({ error: { error: 'book not found' }, response }),
    ).toThrowError(ApiRequestError)

    try {
      unwrap({ error: { error: 'book not found' }, response })
    } catch (err) {
      expect(err).toBeInstanceOf(ApiRequestError)
      expect((err as ApiRequestError).status).toBe(404)
      expect((err as ApiRequestError).message).toBe('book not found')
    }
  })

  it('falls back to statusText when error payload has no message', () => {
    const response = new Response(null, {
      status: 500,
      statusText: 'Internal Server Error',
    })

    expect(() => unwrap({ error: undefined, response })).toThrow(
      'Internal Server Error',
    )
  })

  it('extracts message from Error instances and falls back cleanly', () => {
    expect(getApiErrorMessage(new Error('network down'))).toBe('network down')
    expect(getApiErrorMessage(null, 'fallback')).toBe('fallback')
  })
})
