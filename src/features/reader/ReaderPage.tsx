import { Link, useParams } from '@tanstack/react-router'
import { useState } from 'react'
import { getApiErrorMessage, getBookFileUrl } from '../../api'
import type { BookFile } from '../../types'
import { useBook, useBookAnnotations } from '../book/queries'
import { EpubReader } from './EpubReader'
import { PdfReader } from './PdfReader'
import {
  useCreateAnnotationMutation,
  useDebouncedProgressSync,
  useReadingProgress,
} from './queries'
import {
  HIGHLIGHT_COLORS,
  type HighlightColorName,
  type ReaderSelection,
} from './types'

function isSupportedFormat(format: string): boolean {
  const normalized = format.toLowerCase()
  return normalized === 'epub' || normalized === 'pdf'
}

function pickDefaultFile(files: readonly BookFile[]): BookFile | undefined {
  return (
    files.find((file) => file.format.toLowerCase() === 'epub') ??
    files.find((file) => file.format.toLowerCase() === 'pdf') ??
    files[0]
  )
}

export function ReaderPage() {
  const { bookId } = useParams({ from: '/books/$bookId/read' })
  const bookQuery = useBook(bookId)
  const progressQuery = useReadingProgress(bookId)
  const annotationsQuery = useBookAnnotations(bookId)
  const createAnnotationMutation = useCreateAnnotationMutation(bookId)
  const { scheduleSync, isSaving } = useDebouncedProgressSync(bookId)

  const [selectedFileId, setSelectedFileId] = useState<string | null>(null)
  const [highlightColor, setHighlightColor] =
    useState<HighlightColorName>('yellow')
  const [pendingSelection, setPendingSelection] =
    useState<ReaderSelection | null>(null)
  const [highlightStatus, setHighlightStatus] = useState<string | null>(null)

  if (bookQuery.isPending || progressQuery.isPending) {
    return (
      <div className="flex h-[calc(100vh-10rem)] items-center justify-center text-sm text-stone-500 dark:text-stone-400">
        Loading reader…
      </div>
    )
  }

  if (bookQuery.isError) {
    return (
      <div className="space-y-4">
        <Link
          to="/books/$bookId"
          params={{ bookId }}
          className="inline-flex items-center gap-1.5 text-sm text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100"
        >
          ← Back to book
        </Link>
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
          <p className="font-medium">Unable to load book</p>
          <p className="mt-1 text-red-600 dark:text-red-400">
            {getApiErrorMessage(bookQuery.error)}
          </p>
        </div>
      </div>
    )
  }

  const book = bookQuery.data
  const activeFile =
    book.files.find((f) => f.id === selectedFileId) ??
    pickDefaultFile(book.files)

  if (!activeFile) {
    return (
      <div className="space-y-4">
        <Link
          to="/books/$bookId"
          params={{ bookId }}
          className="inline-flex items-center gap-1.5 text-sm text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100"
        >
          ← Back to book
        </Link>
        <div className="rounded-lg border border-dashed border-stone-300 p-8 text-center text-sm text-stone-600 dark:border-stone-800 dark:text-stone-400">
          This book does not have any readable files attached.
        </div>
      </div>
    )
  }

  function handleHighlightSelection() {
    if (!pendingSelection || createAnnotationMutation.isPending) {
      return
    }
    const selectionToSave = pendingSelection
    setHighlightStatus(null)

    createAnnotationMutation.mutate(
      {
        ...selectionToSave.input,
        color: highlightColor,
      },
      {
        onSuccess: () => {
          selectionToSave.clear()
          setHighlightStatus('Highlighted')
          window.setTimeout(() => {
            setHighlightStatus((prev) => (prev === 'Highlighted' ? null : prev))
          }, 2000)
        },
      },
    )
  }

  const format = activeFile.format.toLowerCase()
  const fileUrl = getBookFileUrl(book.id, activeFile.id)
  const savedProgress = progressQuery.data
  const annotations = annotationsQuery.data ?? []

  return (
    <div className="space-y-3">
      {/* Reader header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            to="/books/$bookId"
            params={{ bookId: book.id }}
            className="shrink-0 text-sm font-medium text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100"
          >
            ← Back
          </Link>
          <h1
            title={book.title}
            className="truncate text-base font-semibold text-stone-900 dark:text-stone-100"
          >
            {book.title}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-stone-500 dark:text-stone-400">
          {isSupportedFormat(format) && (
            <div className="flex items-center gap-2 rounded-lg border border-stone-200 bg-white px-2 py-1 dark:border-stone-800 dark:bg-stone-900">
              <div
                role="group"
                aria-label="Highlight color"
                className="flex items-center gap-1"
              >
                {HIGHLIGHT_COLORS.map((color) => (
                  <button
                    key={color.name}
                    type="button"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => setHighlightColor(color.name)}
                    aria-label={`${color.label} highlight`}
                    aria-pressed={highlightColor === color.name}
                    title={color.label}
                    style={{ backgroundColor: color.hex }}
                    className={`h-4 w-4 rounded-full transition ${
                      highlightColor === color.name
                        ? 'ring-2 ring-stone-900 ring-offset-1 dark:ring-stone-100 dark:ring-offset-stone-900'
                        : 'opacity-70 hover:opacity-100'
                    }`}
                  />
                ))}
              </div>

              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={handleHighlightSelection}
                disabled={
                  !pendingSelection || createAnnotationMutation.isPending
                }
                title={
                  pendingSelection
                    ? 'Highlight selected text'
                    : 'Select text in the book to highlight'
                }
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition ${
                  pendingSelection
                    ? 'bg-amber-400 text-stone-950 hover:bg-amber-300'
                    : 'bg-stone-100 text-stone-400 dark:bg-stone-800 dark:text-stone-500'
                } disabled:cursor-not-allowed`}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-3.5 w-3.5"
                  aria-hidden="true"
                >
                  <path d="m9 11-6 6v3h9l3-3" />
                  <path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4" />
                </svg>
                {createAnnotationMutation.isPending
                  ? 'Saving…'
                  : 'Highlight'}
              </button>
            </div>
          )}

          {highlightStatus && (
            <span className="font-medium text-emerald-600 dark:text-emerald-400">
              {highlightStatus}
            </span>
          )}

          {createAnnotationMutation.isError && (
            <span className="text-red-600 dark:text-red-400">
              {getApiErrorMessage(createAnnotationMutation.error)}
            </span>
          )}

          {book.files.length > 1 && (
            <select
              aria-label="Select file format"
              value={activeFile.id}
              onChange={(event) => setSelectedFileId(event.target.value)}
              className="rounded-md border border-stone-300 bg-white px-2 py-1 text-xs text-stone-800 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
            >
              {book.files.map((file) => (
                <option key={file.id} value={file.id}>
                  {file.format.toUpperCase()} — {file.original_filename}
                </option>
              ))}
            </select>
          )}
          <span>{isSaving ? 'Saving progress…' : 'Progress synced'}</span>
        </div>
      </div>

      {format === 'epub' ? (
        <EpubReader
          key={activeFile.id}
          fileUrl={fileUrl}
          initialLocation={savedProgress?.location}
          annotations={annotations}
          onProgressChange={scheduleSync}
          onSelectionChange={setPendingSelection}
        />
      ) : format === 'pdf' ? (
        <PdfReader
          key={activeFile.id}
          fileUrl={fileUrl}
          initialPage={savedProgress?.page}
          annotations={annotations}
          onProgressChange={scheduleSync}
          onSelectionChange={setPendingSelection}
        />
      ) : (
        <div className="rounded-xl border border-stone-200 bg-white p-8 text-center dark:border-stone-800 dark:bg-stone-900">
          <p className="text-sm text-stone-600 dark:text-stone-400">
            In-browser reading is not supported for{' '}
            <span className="font-semibold uppercase">{activeFile.format}</span>{' '}
            files{!isSupportedFormat(activeFile.format) ? ' yet' : ''}.
          </p>
          <a
            href={getBookFileUrl(book.id, activeFile.id, { download: true })}
            className="mt-4 inline-flex items-center rounded-md bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-800 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-200"
          >
            Download file
          </a>
        </div>
      )}
    </div>
  )
}
