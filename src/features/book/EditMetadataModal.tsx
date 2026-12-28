import { useEffect, useState, type FormEvent } from 'react'
import { getApiErrorMessage } from '../../api'
import type { Book, MetadataSuggestion, UpdateBookInput } from '../../types'
import {
  useSetBookCoverFromUrlMutation,
  useUpdateBookMutation,
} from './queries'

interface EditMetadataModalProps {
  book: Book
  initialSuggestion?: MetadataSuggestion | null
  onClose: () => void
}

function splitCommaList(value: string): string[] {
  return value
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0)
}

function emptyToNull(value: string): string | null {
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

export function EditMetadataModal({
  book,
  initialSuggestion,
  onClose,
}: EditMetadataModalProps) {
  const updateBookMutation = useUpdateBookMutation(book.id)
  const setCoverMutation = useSetBookCoverFromUrlMutation(book.id)

  const [title, setTitle] = useState(initialSuggestion?.title ?? book.title)
  const [subtitle, setSubtitle] = useState(
    initialSuggestion?.subtitle ?? book.subtitle ?? '',
  )
  const [sortTitle, setSortTitle] = useState(book.sort_title)
  const [authors, setAuthors] = useState(
    (initialSuggestion?.authors ?? book.authors.map((a) => a.name)).join(', '),
  )
  const [publisher, setPublisher] = useState(
    initialSuggestion?.publisher ?? book.publisher ?? '',
  )
  const [publishedDate, setPublishedDate] = useState(
    initialSuggestion?.published_date ?? book.published_date ?? '',
  )
  const [language, setLanguage] = useState(
    initialSuggestion?.language ?? book.language ?? '',
  )
  const [isbn13, setIsbn13] = useState(
    initialSuggestion?.isbn_13 ?? book.isbn_13 ?? '',
  )
  const [isbn10, setIsbn10] = useState(
    initialSuggestion?.isbn_10 ?? book.isbn_10 ?? '',
  )
  const [tags, setTags] = useState(
    (initialSuggestion?.tags ?? book.tags).join(', '),
  )
  const [description, setDescription] = useState(
    initialSuggestion?.description ?? book.description ?? '',
  )
  const [applyCover, setApplyCover] = useState(
    Boolean(initialSuggestion?.cover_url),
  )
  const [validationError, setValidationError] = useState<string | null>(null)

  const isSaving = updateBookMutation.isPending || setCoverMutation.isPending

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !isSaving) {
        onClose()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isSaving, onClose])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setValidationError(null)

    const trimmedTitle = title.trim()
    if (!trimmedTitle) {
      setValidationError('Title is required.')
      return
    }

    const payload: UpdateBookInput = {
      title: trimmedTitle,
      subtitle: emptyToNull(subtitle),
      sort_title: sortTitle.trim() || trimmedTitle,
      authors: splitCommaList(authors),
      publisher: emptyToNull(publisher),
      published_date: emptyToNull(publishedDate),
      language: emptyToNull(language),
      isbn_13: emptyToNull(isbn13),
      isbn_10: emptyToNull(isbn10),
      tags: splitCommaList(tags),
      description: emptyToNull(description),
    }

    try {
      await updateBookMutation.mutateAsync(payload)
      if (applyCover && initialSuggestion?.cover_url) {
        await setCoverMutation.mutateAsync(initialSuggestion.cover_url)
      }
      onClose()
    } catch {
      // Mutation error state renders inline below
    }
  }

  const serverError = updateBookMutation.isError
    ? getApiErrorMessage(updateBookMutation.error)
    : setCoverMutation.isError
      ? getApiErrorMessage(setCoverMutation.error)
      : null
  const errorMessage = validationError ?? serverError

  const inputClass =
    'block w-full rounded-md border border-stone-300 bg-white px-3 py-1.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-stone-500 focus:outline-none focus:ring-1 focus:ring-stone-500 disabled:bg-stone-100 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100 dark:placeholder:text-stone-500 dark:focus:border-stone-400 dark:focus:ring-stone-400 dark:disabled:bg-stone-800'

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-metadata-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/70 p-4 backdrop-blur-xs"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-stone-200 bg-white shadow-xl dark:border-stone-800 dark:bg-stone-900">
        <div className="flex items-center justify-between border-b border-stone-200 px-6 py-4 dark:border-stone-800">
          <div>
            <h2
              id="edit-metadata-title"
              className="text-lg font-semibold text-stone-900 dark:text-stone-100"
            >
              Edit metadata
            </h2>
            {initialSuggestion && (
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Pre-filled from{' '}
                {initialSuggestion.provider === 'openlibrary'
                  ? 'Open Library'
                  : 'Google Books'}
                —review before saving.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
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

        <form
          onSubmit={handleSubmit}
          className="flex flex-1 flex-col overflow-hidden"
        >
          <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1 sm:col-span-2">
                <label
                  htmlFor="meta-title"
                  className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                >
                  Title
                </label>
                <input
                  id="meta-title"
                  type="text"
                  required
                  disabled={isSaving}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="meta-subtitle"
                  className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                >
                  Subtitle
                </label>
                <input
                  id="meta-subtitle"
                  type="text"
                  disabled={isSaving}
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="meta-sort-title"
                  className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                >
                  Sort title
                </label>
                <input
                  id="meta-sort-title"
                  type="text"
                  disabled={isSaving}
                  value={sortTitle}
                  onChange={(e) => setSortTitle(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label
                  htmlFor="meta-authors"
                  className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                >
                  Authors (comma-separated)
                </label>
                <input
                  id="meta-authors"
                  type="text"
                  disabled={isSaving}
                  value={authors}
                  onChange={(e) => setAuthors(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="meta-publisher"
                  className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                >
                  Publisher
                </label>
                <input
                  id="meta-publisher"
                  type="text"
                  disabled={isSaving}
                  value={publisher}
                  onChange={(e) => setPublisher(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="meta-published-date"
                  className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                >
                  Published date
                </label>
                <input
                  id="meta-published-date"
                  type="text"
                  placeholder="e.g. 2021 or 2021-05-14"
                  disabled={isSaving}
                  value={publishedDate}
                  onChange={(e) => setPublishedDate(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="meta-language"
                  className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                >
                  Language
                </label>
                <input
                  id="meta-language"
                  type="text"
                  placeholder="e.g. en"
                  disabled={isSaving}
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="meta-tags"
                  className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                >
                  Tags (comma-separated)
                </label>
                <input
                  id="meta-tags"
                  type="text"
                  disabled={isSaving}
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="meta-isbn13"
                  className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                >
                  ISBN-13
                </label>
                <input
                  id="meta-isbn13"
                  type="text"
                  disabled={isSaving}
                  value={isbn13}
                  onChange={(e) => setIsbn13(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="meta-isbn10"
                  className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                >
                  ISBN-10
                </label>
                <input
                  id="meta-isbn10"
                  type="text"
                  disabled={isSaving}
                  value={isbn10}
                  onChange={(e) => setIsbn10(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label
                  htmlFor="meta-description"
                  className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                >
                  Description
                </label>
                <textarea
                  id="meta-description"
                  rows={4}
                  disabled={isSaving}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            {initialSuggestion?.cover_url && (
              <label className="flex items-center gap-2.5 rounded-lg border border-stone-200 bg-stone-50 px-3 py-2.5 text-sm text-stone-700 dark:border-stone-800 dark:bg-stone-950/60 dark:text-stone-300">
                <input
                  type="checkbox"
                  checked={applyCover}
                  disabled={isSaving}
                  onChange={(e) => setApplyCover(e.target.checked)}
                  className="h-4 w-4 rounded border-stone-300 accent-stone-900 dark:accent-stone-100"
                />
                <span>Also replace cover image with suggestion cover</span>
              </label>
            )}

            {errorMessage && (
              <div
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
              >
                {errorMessage}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-stone-200 px-6 py-3.5 dark:border-stone-800">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="rounded-md border border-stone-300 bg-white px-3.5 py-1.5 text-sm font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-md bg-stone-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-200"
            >
              {isSaving ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
