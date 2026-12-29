import { Link } from '@tanstack/react-router'
import { useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import { getApiErrorMessage } from '../../api'
import type { IngestResult, PotentialDuplicateConflict } from '../../types'
import { DuplicateConflictPanel } from './DuplicateConflictPanel'
import {
  useUploadBookMutation,
  type UploadHighlightsChoice,
} from './queries'
import { createUploadItemId, formatBytes } from './uploadUtils'

type UploadStatus =
  | 'queued'
  | 'uploading'
  | 'conflict'
  | 'skipped'
  | 'done'
  | 'error'

interface UploadQueueItem {
  id: string
  file: File
  status: UploadStatus
  force?: boolean
  result?: IngestResult
  conflict?: PotentialDuplicateConflict
  highlightsChoice?: UploadHighlightsChoice
  error?: string
}

interface PendingHighlightPrompt {
  itemId: string
  file: File
  result: IngestResult
  force?: boolean
}

const SUPPORTED_EXTENSIONS = new Set(['.epub', '.pdf'])

function isSupportedBookFile(file: File): boolean {
  const lower = file.name.toLowerCase()
  for (const ext of SUPPORTED_EXTENSIONS) {
    if (lower.endsWith(ext)) {
      return true
    }
  }
  return (
    file.type === 'application/epub+zip' || file.type === 'application/pdf'
  )
}

export function IngestPage() {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const uploadMutation = useUploadBookMutation()

  const [items, setItems] = useState<UploadQueueItem[]>([])
  const [isDragging, setIsDragging] = useState(false)
  const [highlightPrompts, setHighlightPrompts] = useState<
    PendingHighlightPrompt[]
  >([])
  const [isApplyingChoice, setIsApplyingChoice] = useState(false)
  const [choiceError, setChoiceError] = useState<string | null>(null)
  const pendingQueueRef = useRef<UploadQueueItem[]>([])
  const isProcessingRef = useRef(false)

  const activePrompt = highlightPrompts[0] ?? null

  async function drainQueue() {
    if (isProcessingRef.current) {
      return
    }
    isProcessingRef.current = true

    try {
      while (pendingQueueRef.current.length > 0) {
        const item = pendingQueueRef.current.shift()
        if (!item) {
          continue
        }

        if (!isSupportedBookFile(item.file)) {
          setItems((prev) =>
            prev.map((entry) =>
              entry.id === item.id
                ? {
                    ...entry,
                    status: 'error',
                    error: 'Unsupported file type. Please upload EPUB or PDF.',
                  }
                : entry,
            ),
          )
          continue
        }

        setItems((prev) =>
          prev.map((entry) =>
            entry.id === item.id
              ? {
                  ...entry,
                  status: 'uploading',
                  conflict: undefined,
                  error: undefined,
                }
              : entry,
          ),
        )

        try {
          const outcome = await uploadMutation.mutateAsync({
            file: item.file,
            force: item.force,
          })

          if (outcome.status === 'potential_duplicate') {
            setItems((prev) =>
              prev.map((entry) =>
                entry.id === item.id
                  ? {
                      ...entry,
                      status: 'conflict',
                      conflict: outcome.conflict,
                      error: undefined,
                    }
                  : entry,
              ),
            )
            continue
          }

          const { result } = outcome
          setItems((prev) =>
            prev.map((entry) =>
              entry.id === item.id
                ? {
                    ...entry,
                    status: 'done',
                    result,
                    conflict: undefined,
                    error: undefined,
                  }
                : entry,
            ),
          )

          if (result.embedded_highlight_count > 0) {
            setHighlightPrompts((prev) => [
              ...prev,
              {
                itemId: item.id,
                file: item.file,
                result,
                force: item.force,
              },
            ])
          }
        } catch (err) {
          setItems((prev) =>
            prev.map((entry) =>
              entry.id === item.id
                ? {
                    ...entry,
                    status: 'error',
                    error: getApiErrorMessage(err, 'Upload failed'),
                  }
                : entry,
            ),
          )
        }
      }
    } finally {
      isProcessingRef.current = false
    }
  }

  function enqueueFiles(fileList: FileList | File[]) {
    const files = Array.from(fileList)
    if (files.length === 0) {
      return
    }

    const newItems: UploadQueueItem[] = files.map((file) => ({
      id: createUploadItemId(file),
      file,
      status: 'queued',
    }))

    setItems((prev) => [...newItems, ...prev])
    pendingQueueRef.current.push(...newItems)
    void drainQueue()
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    if (event.target.files) {
      enqueueFiles(event.target.files)
      event.target.value = ''
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setIsDragging(false)
    if (event.dataTransfer.files.length > 0) {
      enqueueFiles(event.dataTransfer.files)
    }
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    if (!isDragging) {
      setIsDragging(true)
    }
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    if (event.currentTarget === event.target) {
      setIsDragging(false)
    }
  }

  function handleRetry(item: UploadQueueItem) {
    const nextItem: UploadQueueItem = {
      ...item,
      status: 'queued',
      conflict: undefined,
      error: undefined,
    }
    setItems((prev) =>
      prev.map((entry) => (entry.id === item.id ? nextItem : entry)),
    )
    pendingQueueRef.current.push(nextItem)
    void drainQueue()
  }

  function handleForceUpload(item: UploadQueueItem) {
    const forcedItem: UploadQueueItem = {
      ...item,
      status: 'queued',
      force: true,
      conflict: undefined,
      error: undefined,
    }
    setItems((prev) =>
      prev.map((entry) => (entry.id === item.id ? forcedItem : entry)),
    )
    pendingQueueRef.current.push(forcedItem)
    void drainQueue()
  }

  function handleSkipConflict(itemId: string) {
    setItems((prev) =>
      prev.map((entry) =>
        entry.id === itemId
          ? {
              ...entry,
              status: 'skipped',
              conflict: undefined,
              error: undefined,
            }
          : entry,
      ),
    )
  }

  function handleSkipAllConflicts() {
    setItems((prev) =>
      prev.map((entry) =>
        entry.status === 'conflict'
          ? {
              ...entry,
              status: 'skipped',
              conflict: undefined,
              error: undefined,
            }
          : entry,
      ),
    )
  }

  function handleForceUploadAllConflicts() {
    const forcedItems = items
      .filter((entry) => entry.status === 'conflict')
      .map(
        (entry): UploadQueueItem => ({
          ...entry,
          status: 'queued',
          force: true,
          conflict: undefined,
          error: undefined,
        }),
      )

    if (forcedItems.length === 0) {
      return
    }

    const forcedById = new Map(forcedItems.map((entry) => [entry.id, entry]))
    setItems((prev) =>
      prev.map((entry) =>
        entry.status === 'conflict' ? (forcedById.get(entry.id) ?? entry) : entry,
      ),
    )
    pendingQueueRef.current.push(...forcedItems)
    void drainQueue()
  }

  async function handleHighlightsDecision(choice: UploadHighlightsChoice) {
    if (!activePrompt || isApplyingChoice) {
      return
    }
    setIsApplyingChoice(true)
    setChoiceError(null)

    try {
      const outcome = await uploadMutation.mutateAsync({
        file: activePrompt.file,
        highlights: choice,
        force: activePrompt.force,
      })
      if (outcome.status === 'potential_duplicate') {
        setChoiceError(outcome.conflict.error)
        return
      }
      setItems((prev) =>
        prev.map((entry) =>
          entry.id === activePrompt.itemId
            ? { ...entry, result: outcome.result, highlightsChoice: choice }
            : entry,
        ),
      )
      setHighlightPrompts((prev) => prev.slice(1))
    } catch (err) {
      setChoiceError(getApiErrorMessage(err, 'Failed to apply highlight choice'))
    } finally {
      setIsApplyingChoice(false)
    }
  }

  const conflictCount = items.filter((item) => item.status === 'conflict').length
  const hasFinished = items.some(
    (item) =>
      item.status === 'done' ||
      item.status === 'error' ||
      item.status === 'skipped',
  )

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-stone-900 dark:text-stone-100">
          Upload Books
        </h1>
        <p className="text-sm text-stone-600 dark:text-stone-400">
          Add EPUB or PDF files to your library. Exact and potential duplicate
          books are detected automatically.
        </p>
      </div>

      {/* Dropzone */}
      <div
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-12 text-center transition ${
          isDragging
            ? 'border-stone-500 bg-stone-100 dark:border-stone-400 dark:bg-stone-900'
            : 'border-stone-300 bg-white hover:border-stone-400 dark:border-stone-700 dark:bg-stone-900/60 dark:hover:border-stone-600'
        }`}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-10 w-10 text-stone-400 dark:text-stone-500"
          aria-hidden="true"
        >
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="17 8 12 3 7 8" />
          <line x1="12" x2="12" y1="3" y2="15" />
        </svg>

        <p className="mt-3 text-sm font-medium text-stone-800 dark:text-stone-200">
          Drag and drop EPUB or PDF files here
        </p>
        <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
          You can select multiple files at once
        </p>

        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".epub,.pdf,application/epub+zip,application/pdf"
          onChange={handleFileChange}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="mt-4 rounded-md bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-800 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-200"
        >
          Choose files
        </button>
      </div>

      {/* Upload Queue / Results */}
      {items.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-stone-800 dark:text-stone-200">
              Uploads ({items.length})
            </h2>
            <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-stone-500 dark:text-stone-400">
              {conflictCount >= 2 && (
                <>
                  <button
                    type="button"
                    onClick={handleSkipAllConflicts}
                    className="hover:text-stone-900 dark:hover:text-stone-100"
                  >
                    Skip all duplicates ({conflictCount})
                  </button>
                  <button
                    type="button"
                    onClick={handleForceUploadAllConflicts}
                    className="hover:text-stone-900 dark:hover:text-stone-100"
                  >
                    Upload all anyway
                  </button>
                  {hasFinished && (
                    <span
                      aria-hidden="true"
                      className="text-stone-300 dark:text-stone-700"
                    >
                      ·
                    </span>
                  )}
                </>
              )}
              {hasFinished && (
                <button
                  type="button"
                  onClick={() =>
                    setItems((prev) =>
                      prev.filter(
                        (item) =>
                          item.status === 'queued' ||
                          item.status === 'uploading' ||
                          item.status === 'conflict',
                      ),
                    )
                  }
                  className="hover:text-stone-900 dark:hover:text-stone-100"
                >
                  Clear finished
                </button>
              )}
            </div>
          </div>

          <ul className="divide-y divide-stone-200 overflow-hidden rounded-xl border border-stone-200 bg-white dark:divide-stone-800 dark:border-stone-800 dark:bg-stone-900/70">
            {items.map((item) => {
              const authors = item.result?.book.authors
                .map((a) => a.name)
                .join(', ')

              return (
                <li key={item.id} className="px-4 py-3.5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-medium text-stone-900 dark:text-stone-100">
                          {item.result ? item.result.book.title : item.file.name}
                        </p>

                        {item.status === 'queued' && (
                          <span className="rounded-full bg-stone-200 px-2 py-0.5 text-[11px] font-medium text-stone-700 dark:bg-stone-800 dark:text-stone-300">
                            Queued
                          </span>
                        )}

                        {item.status === 'uploading' && (
                          <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-medium text-sky-800 dark:bg-sky-950/70 dark:text-sky-300">
                            Uploading…
                          </span>
                        )}

                        {item.status === 'conflict' && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                            Possible duplicate
                          </span>
                        )}

                        {item.status === 'skipped' && (
                          <span className="rounded-full bg-stone-200 px-2 py-0.5 text-[11px] font-medium text-stone-600 dark:bg-stone-800 dark:text-stone-400">
                            Skipped
                          </span>
                        )}

                        {item.status === 'done' && item.result && (
                          <span
                            className={
                              item.result.duplicate
                                ? 'rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                                : 'rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                            }
                          >
                            {item.result.duplicate
                              ? 'Already in library'
                              : 'Added'}
                          </span>
                        )}

                        {item.highlightsChoice === 'preserve' && (
                          <span className="rounded-full bg-stone-200 px-2 py-0.5 text-[11px] font-medium text-stone-700 dark:bg-stone-800 dark:text-stone-300">
                            Highlights kept
                          </span>
                        )}

                        {item.highlightsChoice === 'reset' && (
                          <span className="rounded-full bg-stone-200 px-2 py-0.5 text-[11px] font-medium text-stone-700 dark:bg-stone-800 dark:text-stone-300">
                            Highlights removed
                          </span>
                        )}

                        {item.status === 'error' && (
                          <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-medium text-red-800 dark:bg-red-950/70 dark:text-red-300">
                            Failed
                          </span>
                        )}
                      </div>

                      <p className="truncate text-xs text-stone-500 dark:text-stone-400">
                        {item.result
                          ? `${authors || 'Unknown author'} · ${item.result.file.format.toUpperCase()} · ${formatBytes(item.result.file.size_bytes)}`
                          : item.status === 'conflict'
                            ? `${formatBytes(item.file.size)} · Not uploaded yet`
                            : formatBytes(item.file.size)}
                      </p>

                      {item.error && (
                        <p className="text-xs text-red-600 dark:text-red-400">
                          {item.error}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {item.status === 'done' && item.result && (
                        <>
                          <Link
                            to="/books/$bookId"
                            params={{ bookId: item.result.book.id }}
                            className="rounded-md border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
                          >
                            View book
                          </Link>
                          <Link
                            to="/books/$bookId/read"
                            params={{ bookId: item.result.book.id }}
                            className="rounded-md bg-stone-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-stone-800 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-200"
                          >
                            Read
                          </Link>
                        </>
                      )}

                      {item.status === 'conflict' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleSkipConflict(item.id)}
                            className="rounded-md border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
                          >
                            Skip
                          </button>
                          <button
                            type="button"
                            onClick={() => handleForceUpload(item)}
                            className="rounded-md bg-stone-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-stone-800 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-200"
                          >
                            Upload anyway
                          </button>
                        </>
                      )}

                      {item.status === 'error' && (
                        <button
                          type="button"
                          onClick={() => handleRetry(item)}
                          className="rounded-md border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
                        >
                          Retry
                        </button>
                      )}
                    </div>
                  </div>

                  {item.status === 'conflict' && item.conflict && (
                    <DuplicateConflictPanel conflict={item.conflict} />
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {/* Embedded PDF Highlights Prompt */}
      {activePrompt && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="embedded-highlights-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/70 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-xl border border-stone-200 bg-white p-6 shadow-xl dark:border-stone-800 dark:bg-stone-900">
            <h2
              id="embedded-highlights-title"
              className="text-lg font-semibold text-stone-900 dark:text-stone-100"
            >
              Existing highlights detected
            </h2>
            <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">
              <span className="font-semibold text-stone-900 dark:text-stone-100">
                {activePrompt.result.book.title}
              </span>{' '}
              contains{' '}
              <span className="font-semibold text-stone-900 dark:text-stone-100">
                {activePrompt.result.embedded_highlight_count}
              </span>{' '}
              embedded{' '}
              {activePrompt.result.embedded_highlight_count === 1
                ? 'highlight'
                : 'highlights'}
              . Would you like to keep them or remove them?
            </p>

            {choiceError && (
              <div
                role="alert"
                className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
              >
                {choiceError}
              </div>
            )}

            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                disabled={isApplyingChoice}
                onClick={() => void handleHighlightsDecision('reset')}
                className="rounded-md border border-red-200 bg-white px-3.5 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-red-900/60 dark:bg-stone-900 dark:text-red-400 dark:hover:bg-red-950/50"
              >
                {isApplyingChoice ? 'Applying…' : 'Remove highlights'}
              </button>
              <button
                type="button"
                disabled={isApplyingChoice}
                onClick={() => void handleHighlightsDecision('preserve')}
                className="rounded-md bg-stone-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-200"
              >
                {isApplyingChoice ? 'Applying…' : 'Keep highlights'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
