import { Link } from '@tanstack/react-router'
import { useRef } from 'react'
import { getApiErrorMessage } from '../../api'
import type { Book } from '../../types'
import { BookCard } from './BookCard'

interface BookRowProps {
  title: string
  books: readonly Book[]
  progressByBookId?: ReadonlyMap<string, number>
  readBookIds?: ReadonlySet<string>
  isPending: boolean
  error: unknown
  onRetry?: () => void
  emptyMessage?: string
  hideWhenEmpty?: boolean
}

export function BookRow({
  title,
  books,
  progressByBookId,
  readBookIds,
  isPending,
  error,
  onRetry,
  emptyMessage = 'No books in your library yet.',
  hideWhenEmpty = false,
}: BookRowProps) {
  const scrollerRef = useRef<HTMLDivElement>(null)

  if (hideWhenEmpty && !isPending && !error && books.length === 0) {
    return null
  }

  function scrollByDirection(direction: 'left' | 'right') {
    const el = scrollerRef.current
    if (!el) {
      return
    }
    const distance = Math.max(el.clientWidth * 0.8, 320)
    el.scrollBy({
      left: direction === 'left' ? -distance : distance,
      behavior: 'smooth',
    })
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-lg font-semibold tracking-tight text-stone-900 dark:text-stone-100">
          {title}
        </h2>

        {books.length > 0 && (
          <div className="hidden items-center gap-1.5 sm:flex">
            <button
              type="button"
              onClick={() => scrollByDirection('left')}
              aria-label={`Scroll ${title} left`}
              className="rounded-md border border-stone-200 bg-white p-1.5 text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
            >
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
                <path d="m15 18-6-6 6-6" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => scrollByDirection('right')}
              aria-label={`Scroll ${title} right`}
              className="rounded-md border border-stone-200 bg-white p-1.5 text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
            >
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
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>
          </div>
        )}
      </div>

      {isPending ? (
        <div className="flex gap-4 overflow-hidden pb-2">
          {Array.from({ length: 7 }).map((_, index) => (
            <div key={index} className="w-36 shrink-0 space-y-2 sm:w-40">
              <div className="aspect-[2/3] w-full animate-pulse rounded-lg bg-stone-200 dark:bg-stone-800" />
              <div className="h-3.5 w-3/4 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
              <div className="h-3 w-1/2 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
          <p className="font-medium">Failed to load {title.toLowerCase()}</p>
          <p className="mt-1 text-red-600 dark:text-red-400">
            {getApiErrorMessage(error)}
          </p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-3 rounded-md bg-red-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-800 dark:bg-red-800 dark:hover:bg-red-700"
            >
              Retry
            </button>
          )}
        </div>
      ) : books.length === 0 ? (
        <div className="rounded-lg border border-dashed border-stone-300 bg-white/60 p-8 text-center dark:border-stone-800 dark:bg-stone-900/40">
          <p className="text-sm text-stone-600 dark:text-stone-400">
            {emptyMessage}
          </p>
          <Link
            to="/upload"
            className="mt-3 inline-flex items-center rounded-md bg-stone-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-stone-800 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-200"
          >
            Upload a book
          </Link>
        </div>
      ) : (
        <div
          ref={scrollerRef}
          className="flex gap-4 overflow-x-auto pb-3 scroll-smooth"
        >
          {books.map((book) => (
            <BookCard
              key={book.id}
              book={book}
              progress={progressByBookId?.get(book.id)}
              isRead={readBookIds?.has(book.id)}
            />
          ))}
        </div>
      )}
    </section>
  )
}
