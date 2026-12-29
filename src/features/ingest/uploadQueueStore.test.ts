import { describe, expect, it, vi } from 'vitest'
import type {
  Book,
  BookFile,
  IngestResult,
  PotentialDuplicateConflict,
} from '../../types'
import type { UploadBookOutcome, UploadBookVariables } from './queries'
import { createUploadQueueStore } from './uploadQueueStore'

function makeBook(id: string, title: string): Book {
  return {
    id,
    title,
    sort_title: title,
    has_cover: false,
    authors: [
      {
        id: `author-${id}`,
        name: 'Frank Herbert',
        sort_name: 'Herbert, Frank',
        role: 'author',
      },
    ],
    tags: [],
    files: [],
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  }
}

function makeBookFile(
  id: string,
  bookId: string,
  format: 'epub' | 'pdf' = 'epub',
): BookFile {
  return {
    id,
    book_id: bookId,
    format,
    mime_type:
      format === 'pdf' ? 'application/pdf' : 'application/epub+zip',
    size_bytes: 1024,
    original_filename: `${bookId}.${format}`,
    sha256: `sha-${id}`,
    created_at: '2026-01-01T00:00:00Z',
  }
}

function makeIngestResult(
  id: string,
  title: string,
  overrides: Partial<IngestResult> = {},
): IngestResult {
  return {
    book: makeBook(id, title),
    file: makeBookFile(`file-${id}`, id),
    duplicate: false,
    embedded_highlight_count: 0,
    ...overrides,
  }
}

function makeConflict(bookId: string, title: string): PotentialDuplicateConflict {
  return {
    error: 'Potential duplicate detected',
    code: 'potential_duplicate',
    extracted_metadata: {
      title,
      authors: ['Frank Herbert'],
    },
    matches: [
      {
        book: makeBook(bookId, title),
        match_reason: 'title_author',
      },
    ],
  }
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

async function flushMicrotasks() {
  for (let i = 0; i < 6; i += 1) {
    await Promise.resolve()
  }
}

describe('createUploadQueueStore', () => {
  it('continues draining uploads and preserves state after subscribers unmount', async () => {
    const first = deferred<UploadBookOutcome>()
    const second = deferred<UploadBookOutcome>()
    const calls: UploadBookVariables[] = []
    const onIngested = vi.fn()

    const store = createUploadQueueStore({
      upload: (vars) => {
        calls.push(vars)
        return calls.length === 1 ? first.promise : second.promise
      },
      onIngested,
      createId: (file) => `id-${file.name}`,
    })

    const listener = vi.fn()
    const unsubscribe = store.subscribe(listener)

    const file1 = new File(['a'], 'dune.epub', { type: 'application/epub+zip' })
    const file2 = new File(['b'], 'messiah.epub', {
      type: 'application/epub+zip',
    })

    store.enqueueFiles([file1, file2])
    await flushMicrotasks()

    expect(store.getSnapshot().items.map((item) => [item.id, item.status])).toEqual(
      [
        ['id-dune.epub', 'uploading'],
        ['id-messiah.epub', 'queued'],
      ],
    )

    // Simulate navigating away from /upload
    unsubscribe()

    first.resolve({
      status: 'ingested',
      result: makeIngestResult('b1', 'Dune'),
    })
    await flushMicrotasks()

    second.resolve({
      status: 'ingested',
      result: makeIngestResult('b2', 'Dune Messiah'),
    })
    await flushMicrotasks()

    // Simulate navigating back to /upload
    expect(onIngested).toHaveBeenCalledTimes(2)
    expect(store.getSnapshot().items.map((item) => [item.id, item.status])).toEqual(
      [
        ['id-dune.epub', 'done'],
        ['id-messiah.epub', 'done'],
      ],
    )
  })

  it('handles potential duplicates without blocking remaining files and supports force/skip/clearFinished', async () => {
    const upload = vi.fn(async (vars: UploadBookVariables): Promise<UploadBookOutcome> => {
      if (vars.file.name === 'dup1.epub' && !vars.force) {
        return {
          status: 'potential_duplicate',
          conflict: makeConflict('existing-1', 'Dune'),
        }
      }
      if (vars.file.name === 'dup2.epub' && !vars.force) {
        return {
          status: 'potential_duplicate',
          conflict: makeConflict('existing-2', 'Children of Dune'),
        }
      }
      return {
        status: 'ingested',
        result: makeIngestResult(vars.file.name, vars.file.name),
      }
    })

    const store = createUploadQueueStore({
      upload,
      createId: (file) => `id-${file.name}`,
    })

    store.enqueueFiles([
      new File(['1'], 'dup1.epub'),
      new File(['2'], 'fresh.epub'),
      new File(['3'], 'dup2.epub'),
    ])
    await flushMicrotasks()

    expect(store.getSnapshot().items.map((item) => [item.id, item.status])).toEqual(
      [
        ['id-dup1.epub', 'conflict'],
        ['id-fresh.epub', 'done'],
        ['id-dup2.epub', 'conflict'],
      ],
    )

    // Clear finished should keep unresolved conflicts
    store.clearFinished()
    expect(store.getSnapshot().items.map((item) => [item.id, item.status])).toEqual(
      [
        ['id-dup1.epub', 'conflict'],
        ['id-dup2.epub', 'conflict'],
      ],
    )

    // Skip one and force-upload the other
    store.skipConflict('id-dup1.epub')
    store.forceUploadItem('id-dup2.epub')
    await flushMicrotasks()

    expect(store.getSnapshot().items.map((item) => [item.id, item.status])).toEqual(
      [
        ['id-dup1.epub', 'skipped'],
        ['id-dup2.epub', 'done'],
      ],
    )
    expect(upload).toHaveBeenLastCalledWith(
      expect.objectContaining({ force: true }),
    )

    store.clearFinished()
    expect(store.getSnapshot().items).toEqual([])
  })

  it('preserves force=true across retry and embedded PDF highlight choices', async () => {
    let attempts = 0
    const upload = vi.fn(async (vars: UploadBookVariables): Promise<UploadBookOutcome> => {
      attempts += 1
      if (attempts === 1) {
        return {
          status: 'potential_duplicate',
          conflict: makeConflict('existing-pdf', 'Marked Up PDF'),
        }
      }
      if (attempts === 2) {
        throw new Error('Temporary network error')
      }
      return {
        status: 'ingested',
        result: makeIngestResult('pdf-1', 'Marked Up PDF', {
          file: makeBookFile('file-pdf-1', 'pdf-1', 'pdf'),
          embedded_highlight_count: vars.highlights ? 0 : 4,
        }),
      }
    })

    const store = createUploadQueueStore({
      upload,
      createId: (file) => `id-${file.name}`,
    })

    store.enqueueFiles([new File(['pdf'], 'notes.pdf', { type: 'application/pdf' })])
    await flushMicrotasks()
    expect(store.getSnapshot().items[0]?.status).toBe('conflict')

    // Force upload fails transiently
    store.forceUploadItem('id-notes.pdf')
    await flushMicrotasks()
    expect(store.getSnapshot().items[0]?.status).toBe('error')

    // Retry should keep force: true and enqueue highlight prompt
    store.retryItem('id-notes.pdf')
    await flushMicrotasks()
    expect(upload).toHaveBeenNthCalledWith(
      3,
      expect.objectContaining({ force: true }),
    )
    expect(store.getSnapshot().highlightPrompts).toHaveLength(1)

    // Resolving highlights should also forward force: true
    await store.resolveHighlightPrompt('preserve')
    expect(upload).toHaveBeenNthCalledWith(
      4,
      expect.objectContaining({ highlights: 'preserve', force: true }),
    )
    expect(store.getSnapshot().highlightPrompts).toHaveLength(0)
    expect(store.getSnapshot().items[0]?.highlightsChoice).toBe('preserve')
  })

  it('ignores stale in-flight completions after reset()', async () => {
    const inflight = deferred<UploadBookOutcome>()
    const onIngested = vi.fn()

    const store = createUploadQueueStore({
      upload: () => inflight.promise,
      onIngested,
      createId: (file) => `id-${file.name}`,
    })

    store.enqueueFiles([new File(['x'], 'book.epub')])
    await flushMicrotasks()
    expect(store.getSnapshot().items).toHaveLength(1)

    store.reset()
    expect(store.getSnapshot().items).toEqual([])

    inflight.resolve({
      status: 'ingested',
      result: makeIngestResult('stale', 'Stale Book'),
    })
    await flushMicrotasks()

    expect(onIngested).not.toHaveBeenCalled()
    expect(store.getSnapshot().items).toEqual([])
  })
})
