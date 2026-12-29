import { Link } from '@tanstack/react-router'
import { getBookCoverUrl } from '../../api'
import type { PotentialDuplicateConflict } from '../../types'
import {
  formatBytes,
  formatDuplicateMatchReason,
  formatMetadataProvider,
} from './uploadUtils'

interface DuplicateConflictPanelProps {
  conflict: PotentialDuplicateConflict
}

export function DuplicateConflictPanel({
  conflict,
}: DuplicateConflictPanelProps) {
  const { extracted_metadata: extracted, matches } = conflict

  const extractedParts: string[] = []
  if (extracted.title.trim()) {
    extractedParts.push(`“${extracted.title.trim()}”`)
  }
  if (extracted.authors.length > 0) {
    extractedParts.push(extracted.authors.join(', '))
  }
  if (extracted.isbn_13) {
    extractedParts.push(`ISBN-13: ${extracted.isbn_13}`)
  } else if (extracted.isbn_10) {
    extractedParts.push(`ISBN-10: ${extracted.isbn_10}`)
  }

  return (
    <div className="mt-3 space-y-2.5 rounded-lg border border-amber-200/80 bg-amber-50/50 p-3 dark:border-amber-900/60 dark:bg-amber-950/20">
      <div className="space-y-0.5 text-xs text-stone-600 dark:text-stone-400">
        {extractedParts.length > 0 && (
          <p className="truncate">
            <span className="font-medium text-stone-700 dark:text-stone-300">
              Detected in file:
            </span>{' '}
            {extractedParts.join(' · ')}
          </p>
        )}
        <p>
          {matches.length === 1
            ? 'This file looks similar to a book already in your library:'
            : matches.length > 1
              ? `This file looks similar to ${matches.length} books already in your library:`
              : conflict.error}
        </p>
      </div>

      {matches.length > 0 && (
        <ul className="space-y-2">
          {matches.map((match, index) => {
            const { book, match_reason: reason, matched_suggestion: suggestion } =
              match
            const authors = book.authors.map((author) => author.name).join(', ')
            const fileDetails = book.files.map(
              (f) => `${f.format.toUpperCase()} · ${formatBytes(f.size_bytes)}`,
            )
            const metaParts: string[] = [...fileDetails]
            if (book.published_date) {
              metaParts.push(book.published_date)
            }
            if (book.isbn_13) {
              metaParts.push(`ISBN-13: ${book.isbn_13}`)
            } else if (book.isbn_10) {
              metaParts.push(`ISBN-10: ${book.isbn_10}`)
            }

            return (
              <li
                key={`${book.id}-${reason}-${index}`}
                className="flex items-start gap-3 rounded-md border border-stone-200/90 bg-white p-2.5 dark:border-stone-800 dark:bg-stone-900/80"
              >
                <div className="h-14 w-10 shrink-0 overflow-hidden rounded border border-stone-200 bg-stone-100 dark:border-stone-800 dark:bg-stone-800">
                  {book.has_cover ? (
                    <img
                      src={getBookCoverUrl(book.id, {
                        cacheBust: book.updated_at,
                      })}
                      alt={book.title}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center p-1 text-center text-[9px] leading-tight text-stone-500 dark:text-stone-400">
                      No cover
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Link
                      to="/books/$bookId"
                      params={{ bookId: book.id }}
                      target="_blank"
                      rel="noreferrer"
                      className="truncate text-xs font-semibold text-stone-900 hover:underline dark:text-stone-100"
                    >
                      {book.title}
                    </Link>
                    <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                      {formatDuplicateMatchReason(reason)}
                    </span>
                  </div>

                  {book.subtitle && (
                    <p className="truncate text-[11px] text-stone-500 dark:text-stone-400">
                      {book.subtitle}
                    </p>
                  )}

                  <p className="truncate text-xs text-stone-600 dark:text-stone-300">
                    {authors || 'Unknown author'}
                  </p>

                  {metaParts.length > 0 && (
                    <p className="truncate text-[11px] text-stone-500 dark:text-stone-400">
                      {metaParts.join(' · ')}
                    </p>
                  )}

                  {suggestion && (
                    <p className="truncate text-[11px] text-stone-500 dark:text-stone-400">
                      Matched via {formatMetadataProvider(suggestion.provider)}:{' '}
                      “{suggestion.title}”
                      {suggestion.authors.length > 0
                        ? ` by ${suggestion.authors.join(', ')}`
                        : ''}
                    </p>
                  )}
                </div>

                <Link
                  to="/books/$bookId"
                  params={{ bookId: book.id }}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 rounded-md border border-stone-300 bg-white px-2 py-1 text-[11px] font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
                >
                  View ↗
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
