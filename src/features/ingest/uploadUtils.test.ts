import { describe, expect, it } from 'vitest'
import {
  buildUploadFormData,
  createUploadItemId,
  formatBytes,
  formatDuplicateMatchReason,
  formatMetadataProvider,
  isPotentialDuplicateConflict,
} from './uploadUtils'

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

describe('formatBytes', () => {
  it('formats bytes, kilobytes, and megabytes', () => {
    expect(formatBytes(512)).toBe('512 B')
    expect(formatBytes(1536)).toBe('1.5 KB')
    expect(formatBytes(2.5 * 1024 * 1024)).toBe('2.5 MB')
  })
})

describe('buildUploadFormData', () => {
  it('appends file only by default', () => {
    const file = new File(['content'], 'dune.epub', {
      type: 'application/epub+zip',
    })
    const formData = buildUploadFormData({ file })

    expect(formData.get('file')).toBe(file)
    expect(formData.get('highlights')).toBeNull()
    expect(formData.get('force')).toBeNull()
  })

  it('appends highlights and force=true when provided', () => {
    const file = new File(['content'], 'dune.pdf', {
      type: 'application/pdf',
    })
    const formData = buildUploadFormData({
      file,
      highlights: 'preserve',
      force: true,
    })

    expect(formData.get('file')).toBe(file)
    expect(formData.get('highlights')).toBe('preserve')
    expect(formData.get('force')).toBe('true')
  })

  it('omits force when false', () => {
    const file = new File(['content'], 'dune.epub')
    const formData = buildUploadFormData({ file, force: false })

    expect(formData.get('force')).toBeNull()
  })
})

describe('isPotentialDuplicateConflict', () => {
  it('returns true for a valid potential duplicate conflict payload', () => {
    expect(
      isPotentialDuplicateConflict({
        error: 'potential duplicate detected',
        code: 'potential_duplicate',
        matches: [],
        extracted_metadata: {
          title: 'Dune',
          authors: ['Frank Herbert'],
          isbn_13: '9780441172719',
        },
      }),
    ).toBe(true)
  })

  it('returns false for generic API errors or malformed values', () => {
    expect(isPotentialDuplicateConflict({ error: 'conflict' })).toBe(false)
    expect(
      isPotentialDuplicateConflict({
        error: 'other conflict',
        code: 'other_error',
        matches: [],
        extracted_metadata: { title: 'Dune', authors: [] },
      }),
    ).toBe(false)
    expect(
      isPotentialDuplicateConflict({
        error: 'missing matches',
        code: 'potential_duplicate',
        extracted_metadata: { title: 'Dune', authors: [] },
      }),
    ).toBe(false)
    expect(isPotentialDuplicateConflict(null)).toBe(false)
    expect(isPotentialDuplicateConflict(undefined)).toBe(false)
    expect(isPotentialDuplicateConflict('potential_duplicate')).toBe(false)
  })
})

describe('duplicate match formatters', () => {
  it('formats match reasons clearly', () => {
    expect(formatDuplicateMatchReason('isbn_13')).toBe('Same ISBN-13')
    expect(formatDuplicateMatchReason('isbn_10')).toBe('Same ISBN-10')
    expect(formatDuplicateMatchReason('title_author')).toBe(
      'Same title & author',
    )
    expect(formatDuplicateMatchReason('title')).toBe('Same title')
  })

  it('formats external metadata providers', () => {
    expect(formatMetadataProvider('openlibrary')).toBe('Open Library')
    expect(formatMetadataProvider('googlebooks')).toBe('Google Books')
  })
})
