import { useEffect, useState } from 'react'
import { getApiErrorMessage } from '../../api'
import type { Book, MetadataSuggestion, UpdateBookInput } from '../../types'
import {
  useBookMetadataSuggestions,
  useSetBookCoverFromUrlMutation,
  useUpdateBookMutation,
} from './queries'

interface MetadataSuggestionsModalProps {
  book: Book
  onClose: () => void
  onReviewInEditor: (suggestion: MetadataSuggestion) => void
}

function suggestionToUpdateInput(
  suggestion: MetadataSuggestion,
): UpdateBookInput {
  return {
    title: suggestion.title,
    subtitle: suggestion.subtitle ?? null,
    authors: suggestion.authors,
    publisher: suggestion.publisher ?? null,
    published_date: suggestion.published_date ?? null,
    language: suggestion.language ?? null,
    isbn_10: suggestion.isbn_10 ?? null,
    isbn_13: suggestion.isbn_13 ?? null,
    tags: suggestion.tags,
    description: suggestion.description ?? null,
  }
}

export function MetadataSuggestionsModal({
  book,
  onClose,
  onReviewInEditor,
}: MetadataSuggestionsModalProps) {
  const suggestions = useBookMetadataSuggestions(book.id, true)
  const updateBookMutation = useUpdateBookMutation(book.id)
  const setCoverMutation = useSetBookCoverFromUrlMutation(book.id)

  const [applyCover, setApplyCover] = useState(true)
  const [applyingId, setApplyingId] = useState<string | null>(null)

  const isApplying = updateBookMutation.isPending || setCoverMutation.isPending

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !isApplying) {
        onClose()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isApplying, onClose])

  async function handleApply(suggestion: MetadataSuggestion) {
    const key = `${suggestion.provider}:${suggestion.external_id}`
    setApplyingId(key)
    try {
      await updateBookMutation.mutateAsync(suggestionToUpdateInput(suggestion))
      if (applyCover && suggestion.cover_url) {
        await setCoverMutation.mutateAsync(suggestion.cover_url)
      }
      onClose()
    } catch {
      // Error displayed inline below
    } finally {
      setApplyingId(null)
    }
  }

  const applyError = updateBookMutation.isError
    ? getApiErrorMessage(updateBookMutation.error)
    : setCoverMutation.isError
      ? getApiErrorMessage(setCoverMutation.error)
      : null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="suggestions-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/70 p-4 backdrop-blur-xs"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-stone-200 bg-white shadow-xl dark:border-stone-800 dark:bg-stone-900">
        <div className="flex items-center justify-between border-b border-stone-200 px-6 py-4 dark:border-stone-800">
          <div>
            <h2
              id="suggestions-modal-title"
              className="text-lg font-semibold text-stone-900 dark:text-stone-100"
            >
              Metadata suggestions
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Matches from Open Library and Google Books for “{book.title}”.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isApplying}
            aria-label="Close modal"
            className="rounded-md p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-900 disabled:opacity-50 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-5 w-5"
              aria-hidden="true"
            >
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {applyError && (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
            >
              {applyError}
            </div>
          )}

          {suggestions.data?.warnings && suggestions.data.warnings.length > 0 && (
            <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
              {suggestions.data.warnings.join(' · ')}
            </div>
          )}

          {suggestions.isPending ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <div
                  key={index}
                  className="flex gap-4 rounded-lg border border-stone-200 p-4 dark:border-stone-800"
                >
                  <div className="h-28 w-20 shrink-0 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-2/3 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
                    <div className="h-3 w-1/3 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
                    <div className="h-3 w-full animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
                  </div>
                </div>
              ))}
            </div>
          ) : suggestions.isError ? (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
              <p className="font-medium">Failed to fetch suggestions</p>
              <p className="mt-1 text-red-600 dark:text-red-400">
                {getApiErrorMessage(suggestions.error)}
              </p>
              <button
                type="button"
                onClick={() => void suggestions.refetch()}
                className="mt-3 rounded-md bg-red-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-800 dark:bg-red-800 dark:hover:bg-red-700"
              >
                Retry
              </button>
            </div>
          ) : suggestions.data.items.length === 0 ? (
            <div className="rounded-lg border border-dashed border-stone-300 p-8 text-center text-sm text-stone-500 dark:border-stone-800 dark:text-stone-400">
              No external metadata matches found for this book.
            </div>
          ) : (
            <>
              <label className="flex items-center gap-2 text-xs text-stone-600 dark:text-stone-400">
                <input
                  type="checkbox"
                  checked={applyCover}
                  disabled={isApplying}
                  onChange={(e) => setApplyCover(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-stone-300 accent-stone-900 dark:accent-stone-100"
                />
                <span>
                  Also replace cover image when applying a suggestion that has
                  one
                </span>
              </label>

              <div className="space-y-3">
                {suggestions.data.items.map((item) => {
                  const key = `${item.provider}:${item.external_id}`
                  const isThisApplying = applyingId === key
                  const providerLabel =
                    item.provider === 'openlibrary'
                      ? 'Open Library'
                      : 'Google Books'

                  return (
                    <div
                      key={key}
                      className="flex flex-col gap-4 rounded-lg border border-stone-200 bg-stone-50/50 p-4 sm:flex-row dark:border-stone-800 dark:bg-stone-950/50"
                    >
                      <div className="h-28 w-20 shrink-0 overflow-hidden rounded border border-stone-200 bg-stone-200 dark:border-stone-800 dark:bg-stone-800">
                        {item.cover_url ? (
                          <img
                            src={item.cover_url}
                            alt={item.title}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center p-2 text-center text-[10px] text-stone-500 dark:text-stone-400">
                            No cover
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                              {item.title}
                            </h3>
                            {item.subtitle && (
                              <p className="text-xs text-stone-500 dark:text-stone-400">
                                {item.subtitle}
                              </p>
                            )}
                          </div>
                          <span className="shrink-0 rounded-full border border-stone-200 bg-white px-2 py-0.5 text-[11px] font-medium text-stone-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300">
                            {providerLabel}
                          </span>
                        </div>

                        {item.authors.length > 0 && (
                          <p className="text-xs font-medium text-stone-700 dark:text-stone-300">
                            {item.authors.join(', ')}
                          </p>
                        )}

                        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-stone-500 dark:text-stone-400">
                          {item.publisher && <span>{item.publisher}</span>}
                          {item.published_date && (
                            <span>{item.published_date}</span>
                          )}
                          {item.isbn_13 && <span>ISBN-13: {item.isbn_13}</span>}
                          {!item.isbn_13 && item.isbn_10 && (
                            <span>ISBN-10: {item.isbn_10}</span>
                          )}
                        </div>

                        {item.description && (
                          <p className="line-clamp-2 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                            {item.description}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-2 pt-1.5">
                          <button
                            type="button"
                            disabled={isApplying}
                            onClick={() => void handleApply(item)}
                            className="rounded-md bg-stone-900 px-3 py-1 text-xs font-medium text-white hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-200"
                          >
                            {isThisApplying ? 'Applying…' : 'Apply'}
                          </button>
                          <button
                            type="button"
                            disabled={isApplying}
                            onClick={() => onReviewInEditor(item)}
                            className="rounded-md border border-stone-300 bg-white px-3 py-1 text-xs font-medium text-stone-700 hover:bg-stone-100 disabled:opacity-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
                          >
                            Review in editor
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-stone-200 px-6 py-3.5 dark:border-stone-800">
          <button
            type="button"
            onClick={() => void suggestions.refetch()}
            disabled={suggestions.isFetching || isApplying}
            className="text-xs font-medium text-stone-600 hover:text-stone-900 disabled:opacity-50 dark:text-stone-400 dark:hover:text-stone-100"
          >
            {suggestions.isFetching ? 'Refreshing…' : 'Refresh suggestions'}
          </button>
          <button
            type="button"
            onClick={onClose}
            disabled={isApplying}
            className="rounded-md border border-stone-300 bg-white px-3.5 py-1.5 text-sm font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
