import { API_BASE_URL } from './client'

export function getBookCoverUrl(
  bookId: string,
  options?: { cacheBust?: string | number },
): string {
  const base = `${API_BASE_URL}/books/${encodeURIComponent(bookId)}/cover`
  if (options?.cacheBust !== undefined) {
    return `${base}?v=${encodeURIComponent(String(options.cacheBust))}`
  }
  return base
}

export function getBookFileUrl(
  bookId: string,
  fileId: string,
  options?: { download?: boolean },
): string {
  const base = `${API_BASE_URL}/books/${encodeURIComponent(bookId)}/files/${encodeURIComponent(fileId)}`
  if (options?.download) {
    return `${base}?download=true`
  }
  return base
}
