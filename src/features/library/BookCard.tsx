import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { getBookCoverUrl } from '../../api'
import type { Book } from '../../types'

interface BookCardProps {
  book: Book
  progress?: number
  isRead?: boolean
}

export function BookCard({ book, progress, isRead = false }: BookCardProps) {
  const [coverFailed, setCoverFailed] = useState(false)
  const showCover = book.has_cover && !coverFailed
  const primaryAuthor = book.authors.map((author) => author.name).join(', ')
  const primaryFormat = book.files[0]?.format?.toUpperCase()
  const clampedProgress =
    progress !== undefined
      ? Math.min(100, Math.max(0, Math.round(progress * 100)))
      : null

  return (
    <Link
      to="/books/$bookId"
      params={{ bookId: book.id }}
      className="group block w-36 shrink-0 focus:outline-none sm:w-40"
    >
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-lg border border-stone-200 bg-stone-200 shadow-sm transition duration-200 group-hover:-translate-y-0.5 group-hover:shadow-md group-focus-visible:ring-2 group-focus-visible:ring-stone-400 dark:border-stone-800 dark:bg-stone-800">
        {showCover ? (
          <img
            src={getBookCoverUrl(book.id)}
            alt={book.title}
            loading="lazy"
            onError={() => setCoverFailed(true)}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full flex-col justify-between bg-gradient-to-br from-stone-200 via-stone-300 to-stone-400 p-3 dark:from-stone-800 dark:via-stone-900 dark:to-stone-950">
            <span className="line-clamp-4 text-sm font-semibold leading-snug text-stone-800 dark:text-stone-200">
              {book.title}
            </span>
            {primaryAuthor && (
              <span className="line-clamp-2 text-xs text-stone-600 dark:text-stone-400">
                {primaryAuthor}
              </span>
            )}
          </div>
        )}

        {primaryFormat && (
          <span className="absolute top-2 right-2 rounded bg-stone-950/75 px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-stone-100 backdrop-blur-xs">
            {primaryFormat}
          </span>
        )}

        {isRead && (
          <span
            title="Read"
            aria-label="Read"
            className={`absolute right-2 flex h-7 w-7 items-center justify-center rounded-full bg-emerald-600 text-white shadow-md ring-2 ring-white/90 dark:bg-emerald-500 dark:ring-stone-900/90 ${
              clampedProgress !== null ? 'bottom-3' : 'bottom-2'
            }`}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-4 w-4"
              aria-hidden="true"
            >
              <path d="M20 6 9 17l-5-5" />
            </svg>
          </span>
        )}

        {clampedProgress !== null && (
          <div
            aria-label={`${clampedProgress}% read`}
            className="absolute inset-x-0 bottom-0 h-1.5 bg-stone-950/60"
          >
            <div
              className="h-full bg-sky-500 transition-[width] duration-300"
              style={{ width: `${clampedProgress}%` }}
            />
          </div>
        )}
      </div>

      <div className="mt-2 space-y-0.5">
        <p
          title={book.title}
          className="truncate text-sm font-medium text-stone-900 group-hover:text-stone-700 dark:text-stone-100 dark:group-hover:text-white"
        >
          {book.title}
        </p>
        <p
          title={primaryAuthor || undefined}
          className="truncate text-xs text-stone-500 dark:text-stone-400"
        >
          {primaryAuthor || 'Unknown author'}
        </p>
      </div>
    </Link>
  )
}
