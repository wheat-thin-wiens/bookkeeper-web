import { describe, expect, it } from 'vitest'
import { createUploadItemId } from './uploadUtils'

describe('createUploadItemId', () => {
  const sampleFile = { name: 'dune.epub', size: 1024 }

  it('uses crypto.randomUUID when available', () => {
    const id = createUploadItemId(sampleFile, {
      randomUUID: () => 'fixed-uuid-1234',
    })
    expect(id).toBe('dune.epub-1024-fixed-uuid-1234')
  })

  it('falls back to a unique ID when crypto.randomUUID is unavailable (non-secure HTTP context)', () => {
    const id1 = createUploadItemId(sampleFile, {})
    const id2 = createUploadItemId(sampleFile, {})
    const id3 = createUploadItemId(sampleFile, undefined)

    expect(id1).toMatch(/^dune\.epub-1024-/)
    expect(id2).toMatch(/^dune\.epub-1024-/)
    expect(id3).toMatch(/^dune\.epub-1024-/)
    expect(new Set([id1, id2, id3]).size).toBe(3)
  })
})
