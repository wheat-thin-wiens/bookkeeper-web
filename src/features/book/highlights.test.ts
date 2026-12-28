import { describe, expect, it } from 'vitest'
import type { Annotation } from '../../types'
import {
  formatAnnotationPages,
  sortAnnotationsByPage,
  summarizePdfImport,
} from './highlights'

function makeAnnotation(overrides: Partial<Annotation> = {}): Annotation {
  return {
    id: 'ann-1',
    user_id: 'user-1',
    book_id: 'book-1',
    location: '',
    page: null,
    quote: 'Sample quote',
    note: null,
    color: 'yellow',
    source: 'user',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

describe('formatAnnotationPages', () => {
  it('formats a single page number', () => {
    expect(formatAnnotationPages(makeAnnotation({ page: 42 }))).toBe('Page 42')
  })

  it('formats a multi-page range from location', () => {
    expect(
      formatAnnotationPages(makeAnnotation({ page: 12, location: '12-13' })),
    ).toBe('Pages 12–13')
    expect(
      formatAnnotationPages(makeAnnotation({ location: 'pages:5-7' })),
    ).toBe('Pages 5–7')
  })

  it('collapses identical start/end range into a single page', () => {
    expect(
      formatAnnotationPages(makeAnnotation({ location: 'page:9-9' })),
    ).toBe('Page 9')
  })

  it('returns null when no page info is available', () => {
    expect(
      formatAnnotationPages(
        makeAnnotation({ page: null, location: 'epubcfi(/6/4!/4/2)' }),
      ),
    ).toBeNull()
  })
})

describe('sortAnnotationsByPage', () => {
  it('sorts by page ascending with pageless annotations last', () => {
    const a = makeAnnotation({ id: 'a', page: 20 })
    const b = makeAnnotation({ id: 'b', page: null })
    const c = makeAnnotation({ id: 'c', page: 5 })

    expect(sortAnnotationsByPage([a, b, c]).map((item) => item.id)).toEqual([
      'c',
      'a',
      'b',
    ])
  })
})

describe('summarizePdfImport', () => {
  it('reports newly imported highlights when none existed before', () => {
    const imported = makeAnnotation({
      id: 'pdf-1',
      page: 10,
      quote: 'First quote',
      source: 'pdf_import',
    })

    const summary = summarizePdfImport([], { imported: 1, items: [imported] })

    expect(summary.addedCount).toBe(1)
    expect(summary.alreadyRegisteredCount).toBe(0)
    expect(summary.newIds.has('pdf-1')).toBe(true)
    expect(summary.message).toBe('Imported 1 new highlight from PDF.')
  })

  it('distinguishes already registered highlights when re-importing', () => {
    const existing = makeAnnotation({
      id: 'pdf-1',
      page: 10,
      quote: 'First quote',
      source: 'pdf_import',
    })

    const summary = summarizePdfImport([existing], {
      imported: 0,
      items: [existing],
    })

    expect(summary.addedCount).toBe(0)
    expect(summary.alreadyRegisteredCount).toBe(1)
    expect(summary.message).toBe(
      '1 PDF highlight is already registered; no new highlights found.',
    )
  })

  it('reports both newly added and already registered highlights', () => {
    const existing = makeAnnotation({
      id: 'pdf-1',
      page: 10,
      quote: 'First quote',
      source: 'pdf_import',
    })
    const added = makeAnnotation({
      id: 'pdf-2',
      page: 22,
      quote: 'Second quote',
      source: 'pdf_import',
    })

    const summary = summarizePdfImport([existing], {
      imported: 1,
      items: [existing, added],
    })

    expect(summary.addedCount).toBe(1)
    expect(summary.alreadyRegisteredCount).toBe(1)
    expect(summary.newIds.has('pdf-2')).toBe(true)
    expect(summary.newIds.has('pdf-1')).toBe(false)
    expect(summary.message).toBe(
      'Imported 1 new highlight (1 already registered).',
    )
  })

  it('reports when no embedded highlights exist in the PDF', () => {
    const summary = summarizePdfImport([], { imported: 0, items: [] })

    expect(summary.addedCount).toBe(0)
    expect(summary.alreadyRegisteredCount).toBe(0)
    expect(summary.message).toBe('No embedded highlights found in this PDF.')
  })
})
