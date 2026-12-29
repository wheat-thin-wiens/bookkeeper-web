import type {
  DuplicateMatch,
  MetadataSuggestion,
  PotentialDuplicateConflict,
} from '../../types'

let nextUploadSequence = 0

export type UploadHighlightsChoice = 'preserve' | 'reset'

export interface UploadBookVariables {
  file: File
  highlights?: UploadHighlightsChoice
  force?: boolean
}

/**
 * Generate a unique queue item ID for an uploaded file.
 * Falls back gracefully when `crypto.randomUUID` is unavailable (e.g. plain HTTP
 * on a LAN IP where `window.isSecureContext` is false).
 */
export function createUploadItemId(
  file: Pick<File, 'name' | 'size'>,
  cryptoObj: { randomUUID?: () => string } | undefined = globalThis.crypto,
): string {
  const unique =
    typeof cryptoObj?.randomUUID === 'function'
      ? cryptoObj.randomUUID()
      : `${Date.now()}-${++nextUploadSequence}-${Math.random().toString(36).slice(2, 10)}`

  return `${file.name}-${file.size}-${unique}`
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function buildUploadFormData({
  file,
  highlights,
  force,
}: UploadBookVariables): FormData {
  const formData = new FormData()
  formData.append('file', file)
  if (highlights) {
    formData.append('highlights', highlights)
  }
  if (force) {
    formData.append('force', 'true')
  }
  return formData
}

export function isPotentialDuplicateConflict(
  value: unknown,
): value is PotentialDuplicateConflict {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  const candidate = value as Partial<PotentialDuplicateConflict>
  return (
    candidate.code === 'potential_duplicate' &&
    typeof candidate.error === 'string' &&
    Array.isArray(candidate.matches) &&
    typeof candidate.extracted_metadata === 'object' &&
    candidate.extracted_metadata !== null
  )
}

export function formatDuplicateMatchReason(
  reason: DuplicateMatch['match_reason'],
): string {
  switch (reason) {
    case 'isbn_13':
      return 'Same ISBN-13'
    case 'isbn_10':
      return 'Same ISBN-10'
    case 'title_author':
      return 'Same title & author'
    case 'title':
      return 'Same title'
  }
}

export function formatMetadataProvider(
  provider: MetadataSuggestion['provider'],
): string {
  switch (provider) {
    case 'openlibrary':
      return 'Open Library'
    case 'googlebooks':
      return 'Google Books'
  }
}
