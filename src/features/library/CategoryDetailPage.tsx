import { Link, useParams } from '@tanstack/react-router'
import { getApiErrorMessage } from '../../api'
import { useShelfDetail } from '../book/queries'
import { BookCard } from './BookCard'
import { useReadBookIds } from './queries'

export function CategoryDetailPage() {
  const { categoryId } = useParams({ from: '/categories/$categoryId' })
  const shelfQuery = useShelfDetail(categoryId)
  const readBookIds = useReadBookIds()

  if (shelfQuery.isPending) {
    return (
      <div className="space-y-6">
        <div className="h-4 w-32 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
        <div className="h-8 w-56 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, index) => (
            <div
              key={index}
              className="aspect-[2/3] animate-pulse rounded-lg bg-stone-200 dark:bg-stone-800"
            />
          ))}
        </div>
      </div>
    )
  }

  if (shelfQuery.isError) {
    return (
      <div className="space-y-4">
        <Link
          to="/categories"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100"
        >
          ← Back to Categories
        </Link>
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
          <p className="font-medium">Unable to load category</p>
          <p className="mt-1 text-red-600 dark:text-red-400">
            {getApiErrorMessage(shelfQuery.error)}
          </p>
          <button
            type="button"
            onClick={() => void shelfQuery.refetch()}
            className="mt-3 rounded-md bg-red-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-800 dark:bg-red-800 dark:hover:bg-red-700"
          >
            Retry
          </button>
        </div>
      </div>
    )
  }

  const category = shelfQuery.data

  return (
    <div className="space-y-6">
      <Link
        to="/categories"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100"
      >
        ← Back to Categories
      </Link>

      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl font-semibold tracking-tight text-stone-900 dark:text-stone-100">
            {category.name}
          </h1>
          <span className="rounded-full bg-stone-200 px-2.5 py-0.5 text-xs font-medium text-stone-700 dark:bg-stone-800 dark:text-stone-300">
            {category.books.length}{' '}
            {category.books.length === 1 ? 'book' : 'books'}
          </span>
        </div>
        {category.description && (
          <p className="text-sm text-stone-600 dark:text-stone-400">
            {category.description}
          </p>
        )}
      </div>

      {category.books.length === 0 ? (
        <div className="rounded-xl border border-dashed border-stone-300 bg-white/60 p-8 text-center text-sm text-stone-600 dark:border-stone-800 dark:bg-stone-900/40 dark:text-stone-400">
          No books in this category yet.
        </div>
      ) : (
        <div className="flex flex-wrap gap-5">
          {category.books.map((book) => (
            <BookCard
              key={book.id}
              book={book}
              isRead={readBookIds.has(book.id)}
            />
          ))}
        </div>
      )}
    </div>
  )
}
