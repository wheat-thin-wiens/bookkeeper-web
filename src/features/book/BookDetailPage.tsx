import { Link, useNavigate, useParams } from '@tanstack/react-router'
import { lazy, Suspense, useState } from 'react'
import { getApiErrorMessage, getBookCoverUrl, getBookFileUrl } from '../../api'
import type { MetadataSuggestion } from '../../types'
import { useCurrentUser } from '../auth/queries'
import {
  useReadingProgress,
  useUpsertReadingProgressMutation,
} from '../reader/queries'
import { BookActionsMenu } from './BookActionsMenu'
import { BookCategoriesButton } from './BookCategoriesButton'
import { BookHighlightsSection } from './BookHighlightsSection'
import { EditMetadataModal } from './EditMetadataModal'
import { MetadataSuggestionsModal } from './MetadataSuggestionsModal'
import {
  useAddToReadingListMutation,
  useBook,
  useBookAnnotations,
  useDeleteAllAnnotationsMutation,
  useDeleteBookMutation,
  useReadingList,
  useRemoveFromReadingListMutation,
} from './queries'

const PickCoverPageModal = lazy(() => import('./PickCoverPageModal'))

function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function formatAddedDate(isoDate: string): string {
  const timestamp = Date.parse(isoDate)
  if (Number.isNaN(timestamp)) {
    return isoDate
  }
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(timestamp))
}

export function BookDetailPage() {
  const { bookId } = useParams({ from: '/books/$bookId' })
  const navigate = useNavigate()
  const { data: currentUser } = useCurrentUser()
  const isAdmin = currentUser?.role === 'admin'
  const bookQuery = useBook(bookId)
  const annotationsQuery = useBookAnnotations(bookId)
  const progressQuery = useReadingProgress(bookId)
  const readingListQuery = useReadingList()
  const upsertProgressMutation = useUpsertReadingProgressMutation(bookId)
  const deleteAllAnnotationsMutation = useDeleteAllAnnotationsMutation(bookId)
  const deleteBookMutation = useDeleteBookMutation(bookId)
  const addToReadingListMutation = useAddToReadingListMutation(bookId)
  const removeFromReadingListMutation = useRemoveFromReadingListMutation(bookId)

  const [activeModal, setActiveModal] = useState<
    | 'edit'
    | 'suggestions'
    | 'pick-cover'
    | 'clear-highlights'
    | 'delete-book'
    | null
  >(null)
  const [draftSuggestion, setDraftSuggestion] =
    useState<MetadataSuggestion | null>(null)
  const [failedCoverKey, setFailedCoverKey] = useState<string | null>(null)

  if (bookQuery.isPending) {
    return (
      <div className="space-y-6">
        <div className="h-4 w-28 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
        <div className="flex flex-col gap-8 md:flex-row">
          <div className="aspect-[2/3] w-56 shrink-0 animate-pulse rounded-xl bg-stone-200 sm:w-64 md:w-72 dark:bg-stone-800" />
          <div className="flex-1 space-y-4">
            <div className="h-8 w-2/3 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
            <div className="h-4 w-1/3 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
            <div className="h-24 w-full animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
          </div>
        </div>
      </div>
    )
  }

  if (bookQuery.isError) {
    return (
      <div className="space-y-4">
        <Link
          to="/library"
          className="inline-flex items-center gap-1.5 text-sm text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100"
        >
          ← Back to Library
        </Link>
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
          <p className="font-medium">Unable to load book</p>
          <p className="mt-1 text-red-600 dark:text-red-400">
            {getApiErrorMessage(bookQuery.error)}
          </p>
          <button
            type="button"
            onClick={() => void bookQuery.refetch()}
            className="mt-3 rounded-md bg-red-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-800 dark:bg-red-800 dark:hover:bg-red-700"
          >
            Retry
          </button>
        </div>
      </div>
    )
  }

  const book = bookQuery.data
  const authorsText = book.authors.map((author) => author.name).join(', ')
  const primaryFile = book.files[0]
  const pdfFile = book.files.find((f) => f.format.toLowerCase() === 'pdf')
  const hasPdfFile = Boolean(pdfFile)
  const isInReadingList =
    readingListQuery.data?.some((item) => item.book_id === book.id) ?? false
  const isUpdatingReadingList =
    addToReadingListMutation.isPending ||
    removeFromReadingListMutation.isPending
  const readingListError = addToReadingListMutation.isError
    ? addToReadingListMutation.error
    : removeFromReadingListMutation.isError
      ? removeFromReadingListMutation.error
      : null
  const pageCount = book.files.find((f) => f.page_count != null)?.page_count
  const coverKey = `${book.id}:${book.updated_at}`
  const showCover = book.has_cover && failedCoverKey !== coverKey

  const metadataItems: Array<{ label: string; value: string }> = [
    ...(book.publisher ? [{ label: 'Publisher', value: book.publisher }] : []),
    ...(book.published_date
      ? [{ label: 'Published', value: book.published_date }]
      : []),
    ...(book.language
      ? [{ label: 'Language', value: book.language.toUpperCase() }]
      : []),
    ...(pageCount != null
      ? [{ label: 'Pages', value: String(pageCount) }]
      : []),
    ...(book.isbn_13 ? [{ label: 'ISBN-13', value: book.isbn_13 }] : []),
    ...(book.isbn_10 ? [{ label: 'ISBN-10', value: book.isbn_10 }] : []),
    { label: 'Added', value: formatAddedDate(book.created_at) },
  ]

  return (
    <div className="space-y-6">
      <Link
        to="/library"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100"
      >
        ← Back to Library
      </Link>

      <div className="flex flex-col gap-8 md:flex-row md:items-start">
        {/* Large Cover Thumbnail */}
        <div className="mx-auto w-56 shrink-0 sm:w-64 md:mx-0 md:w-72">
          <div className="relative aspect-[2/3] w-full overflow-hidden rounded-xl border border-stone-200 bg-stone-200 shadow-lg dark:border-stone-800 dark:bg-stone-800">
            {showCover ? (
              <img
                src={getBookCoverUrl(book.id, { cacheBust: book.updated_at })}
                alt={book.title}
                onError={() => setFailedCoverKey(coverKey)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col justify-between bg-gradient-to-br from-stone-200 via-stone-300 to-stone-400 p-6 dark:from-stone-800 dark:via-stone-900 dark:to-stone-950">
                <span className="line-clamp-5 text-xl font-semibold leading-snug text-stone-800 dark:text-stone-200">
                  {book.title}
                </span>
                {authorsText && (
                  <span className="line-clamp-2 text-sm text-stone-600 dark:text-stone-400">
                    {authorsText}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Metadata & Actions */}
        <div className="min-w-0 flex-1 space-y-6">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 space-y-1.5">
              {book.series && (
                <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                  {book.series.name}
                  {book.series_index != null ? ` · #${book.series_index}` : ''}
                </p>
              )}
              <h1 className="text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl dark:text-stone-100">
                {book.title}
              </h1>
              {book.subtitle && (
                <p className="text-base text-stone-600 dark:text-stone-400">
                  {book.subtitle}
                </p>
              )}
              <p className="text-sm font-medium text-stone-700 dark:text-stone-300">
                {authorsText || 'Unknown author'}
              </p>
            </div>

            <BookActionsMenu
              readingStatus={progressQuery.data?.status ?? null}
              isUpdatingStatus={upsertProgressMutation.isPending}
              hasPdfFile={hasPdfFile}
              highlightCount={annotationsQuery.data?.length ?? 0}
              isClearingHighlights={deleteAllAnnotationsMutation.isPending}
              canDeleteBook={isAdmin}
              isDeletingBook={deleteBookMutation.isPending}
              onEditMetadata={() => {
                setDraftSuggestion(null)
                setActiveModal('edit')
              }}
              onSuggestMetadata={() => {
                setActiveModal('suggestions')
              }}
              onPickCoverPage={() => {
                setActiveModal('pick-cover')
              }}
              onMarkAsRead={() => {
                upsertProgressMutation.mutate({
                  status: 'finished',
                  progress: 1,
                })
              }}
              onMarkAsUnread={() => {
                upsertProgressMutation.mutate({
                  status: 'unread',
                  progress: 0,
                  location: '',
                  page: null,
                })
              }}
              onClearAllHighlights={() => {
                deleteAllAnnotationsMutation.reset()
                setActiveModal('clear-highlights')
              }}
              onDeleteBook={() => {
                deleteBookMutation.reset()
                setActiveModal('delete-book')
              }}
            />
          </div>

          {/* Reading Status Indicator */}
          {progressQuery.data?.status === 'finished' && (
            <div
              role="status"
              className="inline-flex flex-wrap items-center gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-sm font-semibold text-emerald-900 shadow-2xs dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-200"
            >
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white dark:bg-emerald-500">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-3 w-3"
                  aria-hidden="true"
                >
                  <path d="M20 6 9 17l-5-5" />
                </svg>
              </span>
              <span>Read</span>
              {progressQuery.data.finished_at && (
                <span className="text-xs font-normal text-emerald-700 dark:text-emerald-300/90">
                  · Finished {formatAddedDate(progressQuery.data.finished_at)}
                </span>
              )}
            </div>
          )}

          {progressQuery.data?.status === 'reading' && (
            <div
              role="status"
              className="inline-flex items-center gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-2 text-sm font-medium text-sky-900 dark:border-sky-800/70 dark:bg-sky-950/50 dark:text-sky-200"
            >
              <span>
                Reading · {Math.round(progressQuery.data.progress * 100)}%
              </span>
            </div>
          )}

          {/* Primary Action Row */}
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/books/$bookId/read"
              params={{ bookId: book.id }}
              className="inline-flex items-center gap-2 rounded-lg bg-stone-900 px-5 py-2.5 text-sm font-medium text-white shadow-xs hover:bg-stone-800 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-200"
            >
              {progressQuery.data?.status === 'reading'
                ? 'Continue Reading'
                : 'Read'}
            </Link>

            <button
              type="button"
              disabled={readingListQuery.isPending || isUpdatingReadingList}
              onClick={() => {
                if (isInReadingList) {
                  removeFromReadingListMutation.mutate()
                } else {
                  addToReadingListMutation.mutate()
                }
              }}
              className={
                isInReadingList
                  ? 'inline-flex items-center gap-2 rounded-lg border border-sky-300 bg-sky-50 px-4 py-2.5 text-sm font-medium text-sky-800 hover:bg-sky-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300 dark:hover:bg-sky-950'
                  : 'inline-flex items-center gap-2 rounded-lg border border-stone-300 bg-white px-4 py-2.5 text-sm font-medium text-stone-700 hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800'
              }
            >
              {isInReadingList ? (
                <>
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-4 w-4"
                    aria-hidden="true"
                  >
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                  {isUpdatingReadingList ? 'Updating…' : 'In reading list'}
                </>
              ) : (
                <>
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-4 w-4"
                    aria-hidden="true"
                  >
                    <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" />
                    <line x1="12" x2="12" y1="7" y2="13" />
                    <line x1="15" x2="9" y1="10" y2="10" />
                  </svg>
                  {isUpdatingReadingList ? 'Adding…' : 'Add to reading list'}
                </>
              )}
            </button>

            <BookCategoriesButton bookId={book.id} />

            {primaryFile && (
              <a
                href={getBookFileUrl(book.id, primaryFile.id, {
                  download: true,
                })}
                className="inline-flex items-center gap-2 rounded-lg border border-stone-300 bg-white px-4 py-2.5 text-sm font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
              >
                Download ({primaryFile.format.toUpperCase()})
              </a>
            )}
          </div>

          {(upsertProgressMutation.isError || readingListError) && (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
            >
              {getApiErrorMessage(
                upsertProgressMutation.error ?? readingListError,
              )}
            </div>
          )}

          {/* Description */}
          {book.description && (
            <div className="space-y-1.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                Description
              </h2>
              <p className="whitespace-pre-line text-sm leading-relaxed text-stone-700 dark:text-stone-300">
                {book.description}
              </p>
            </div>
          )}

          {/* Metadata Grid */}
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 rounded-xl border border-stone-200 bg-white p-4 sm:grid-cols-3 dark:border-stone-800 dark:bg-stone-900/70">
            {metadataItems.map((item) => (
              <div key={item.label} className="space-y-0.5">
                <dt className="text-xs font-medium text-stone-500 dark:text-stone-400">
                  {item.label}
                </dt>
                <dd className="truncate text-sm font-medium text-stone-900 dark:text-stone-100">
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>

          {/* Tags */}
          {book.tags.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                Tags
              </h2>
              <div className="flex flex-wrap gap-2">
                {book.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-stone-200 bg-white px-3 py-1 text-xs font-medium text-stone-700 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Files */}
          {book.files.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                Files
              </h2>
              <ul className="divide-y divide-stone-200 overflow-hidden rounded-xl border border-stone-200 bg-white dark:divide-stone-800 dark:border-stone-800 dark:bg-stone-900/70">
                {book.files.map((file) => (
                  <li
                    key={file.id}
                    className="flex items-center justify-between gap-4 px-4 py-3 text-sm"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="shrink-0 rounded bg-stone-200 px-2 py-0.5 text-xs font-semibold uppercase text-stone-700 dark:bg-stone-800 dark:text-stone-200">
                        {file.format}
                      </span>
                      <span
                        title={file.original_filename}
                        className="truncate text-stone-800 dark:text-stone-200"
                      >
                        {file.original_filename}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-4">
                      <span className="text-xs text-stone-500 dark:text-stone-400">
                        {formatFileSize(file.size_bytes)}
                      </span>
                      <a
                        href={getBookFileUrl(book.id, file.id, {
                          download: true,
                        })}
                        className="text-xs font-medium text-stone-700 hover:text-stone-950 dark:text-stone-300 dark:hover:text-white"
                      >
                        Download
                      </a>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      <BookHighlightsSection bookId={book.id} hasPdfFile={hasPdfFile} />

      {activeModal === 'edit' && (
        <EditMetadataModal
          book={book}
          initialSuggestion={draftSuggestion}
          onClose={() => {
            setActiveModal(null)
            setDraftSuggestion(null)
          }}
        />
      )}

      {activeModal === 'suggestions' && (
        <MetadataSuggestionsModal
          book={book}
          onClose={() => setActiveModal(null)}
          onReviewInEditor={(suggestion) => {
            setDraftSuggestion(suggestion)
            setActiveModal('edit')
          }}
        />
      )}

      {activeModal === 'pick-cover' && pdfFile && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/70 p-4 text-sm text-stone-200 backdrop-blur-xs">
              Loading page picker…
            </div>
          }
        >
          <PickCoverPageModal
            bookId={book.id}
            fileId={pdfFile.id}
            bookTitle={book.title}
            onClose={() => setActiveModal(null)}
          />
        </Suspense>
      )}

      {activeModal === 'clear-highlights' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-highlights-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/70 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-xl border border-stone-200 bg-white p-6 shadow-xl dark:border-stone-800 dark:bg-stone-900">
            <h2
              id="clear-highlights-title"
              className="text-lg font-semibold text-stone-900 dark:text-stone-100"
            >
              Clear all highlights
            </h2>
            <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">
              Remove all {annotationsQuery.data?.length ?? 0} highlights and
              annotations for{' '}
              <span className="font-semibold text-stone-900 dark:text-stone-100">
                {book.title}
              </span>
              ? This cannot be undone.
            </p>

            {deleteAllAnnotationsMutation.isError && (
              <div
                role="alert"
                className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
              >
                {getApiErrorMessage(deleteAllAnnotationsMutation.error)}
              </div>
            )}

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                disabled={deleteAllAnnotationsMutation.isPending}
                className="rounded-md border border-stone-300 bg-white px-3.5 py-1.5 text-sm font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteAllAnnotationsMutation.isPending}
                onClick={() => {
                  deleteAllAnnotationsMutation.mutate(undefined, {
                    onSuccess: () => setActiveModal(null),
                  })
                }}
                className="rounded-md bg-red-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-red-700 dark:hover:bg-red-600"
              >
                {deleteAllAnnotationsMutation.isPending
                  ? 'Clearing…'
                  : 'Clear all'}
              </button>
            </div>
          </div>
        </div>
      )}

      {isAdmin && activeModal === 'delete-book' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-book-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/70 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-xl border border-stone-200 bg-white p-6 shadow-xl dark:border-stone-800 dark:bg-stone-900">
            <h2
              id="delete-book-title"
              className="text-lg font-semibold text-stone-900 dark:text-stone-100"
            >
              Delete book
            </h2>
            <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">
              Permanently remove{' '}
              <span className="font-semibold text-stone-900 dark:text-stone-100">
                {book.title}
              </span>{' '}
              from your library? This cannot be undone.
            </p>

            {deleteBookMutation.isError && (
              <div
                role="alert"
                className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
              >
                {getApiErrorMessage(deleteBookMutation.error)}
              </div>
            )}

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                disabled={deleteBookMutation.isPending}
                className="rounded-md border border-stone-300 bg-white px-3.5 py-1.5 text-sm font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteBookMutation.isPending}
                onClick={() => {
                  deleteBookMutation.mutate(undefined, {
                    onSuccess: () => {
                      setActiveModal(null)
                      void navigate({ to: '/library', replace: true })
                    },
                  })
                }}
                className="rounded-md bg-red-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-red-700 dark:hover:bg-red-600"
              >
                {deleteBookMutation.isPending ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
