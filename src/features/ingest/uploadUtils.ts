let nextUploadSequence = 0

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
