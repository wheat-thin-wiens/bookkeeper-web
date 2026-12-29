import { Link } from '@tanstack/react-router'
import { getApiErrorMessage } from '../../api'
import { BookCard } from './BookCard'
import { useLibraryBooks, useReadBookIds } from './queries'

const PAGE_SIZE = 48

export function LibraryPage() {
  const libraryQuery = useLibraryBooks(PAGE_SIZE)
  const readBookIds = useReadBookIds()

  if (libraryQuery.isPending) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-40 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
        <div className="flex flex-wrap gap-5">
          {Array.from({ length: 10 }).map((_, index) => (
            <div key={index} className="w-36 shrink-0 space-y-2 sm:w-40">
              <div className="aspect-[2/3] w-full animate-pulse rounded-lg bg-stone-200 dark:bg-stone-800" />
              <div className="h-3.5 w-3/4 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
              <div className="h-3 w-1/2 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (libraryQuery.isError) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold tracking-tight text-stone-900 dark:text-stone-100">
          Library
        </h1>
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
          <p className="font-medium">Unable to load library</p>
          <p className="mt-1 text-red-600 dark:text-red-400">
            {getApiErrorMessage(libraryQuery.error)}
          </p>
          <button
            type="button"
            onClick={() => void libraryQuery.refetch()}
            className="mt-3 rounded-md bg-red-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-800 dark:bg-red-800 dark:hover:bg-red-700"
          >
            Retry
          </button>
        </div>
      </div>
    )
  }

  const books = libraryQuery.data.pages.flatMap((page) => page.items)
  const total = libraryQuery.data.pages[0]?.total ?? books.length

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2.5">
        <h1 className="text-2xl font-semibold tracking-tight text-stone-900 dark:text-stone-100">
          Library
        </h1>
        <span className="rounded-full bg-stone-200 px-2.5 py-0.5 text-xs font-medium text-stone-700 dark:bg-stone-800 dark:text-stone-300">
          {total} {total === 1 ? 'book' : 'books'}
        </span>
      </div>

      {books.length === 0 ? (
        <div className="rounded-xl border border-dashed border-stone-300 bg-white/60 p-8 text-center dark:border-stone-800 dark:bg-stone-900/40">
          <p className="text-sm text-stone-600 dark:text-stone-400">
            No books in your library yet.
          </p>
          <Link
            to="/upload"
            className="mt-3 inline-flex items-center rounded-md bg-stone-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-stone-800 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-200"
          >
            Upload books
          </Link>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-5">
            {books.map((book) => (
              <BookCard
                key={book.id}
                book={book}
                isRead={readBookIds.has(book.id)}
              />
            ))}
          </div>

          {libraryQuery.hasNextPage && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                disabled={libraryQuery.isFetchingNextPage}
                onClick={() => void libraryQuery.fetchNextPage()}
                className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
              >
                {libraryQuery.isFetchingNextPage
                  ? 'Loading…'
                  : `Load more (${books.length} of ${total})`}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
