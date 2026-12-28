import { Link } from '@tanstack/react-router'
import { getApiErrorMessage } from '../../api'
import { useShelves } from '../book/queries'

export function CategoriesPage() {
  const shelvesQuery = useShelves()
  const categories = shelvesQuery.data ?? []

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-stone-900 dark:text-stone-100">
          Categories
        </h1>
      </div>

      {shelvesQuery.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className="h-28 animate-pulse rounded-xl bg-stone-200 dark:bg-stone-800"
            />
          ))}
        </div>
      ) : shelvesQuery.isError ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
          <p className="font-medium">Unable to load categories</p>
          <p className="mt-1 text-red-600 dark:text-red-400">
            {getApiErrorMessage(shelvesQuery.error)}
          </p>
          <button
            type="button"
            onClick={() => void shelvesQuery.refetch()}
            className="mt-3 rounded-md bg-red-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-800 dark:bg-red-800 dark:hover:bg-red-700"
          >
            Retry
          </button>
        </div>
      ) : categories.length === 0 ? (
        <div className="rounded-xl border border-dashed border-stone-300 bg-white/60 p-8 text-center dark:border-stone-800 dark:bg-stone-900/40">
          <p className="text-sm text-stone-600 dark:text-stone-400">
            You haven&apos;t created any categories yet. Add a book to a new
            category from its detail page to get started.
          </p>
          <Link
            to="/library"
            className="mt-3 inline-flex items-center rounded-md bg-stone-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-stone-800 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-200"
          >
            Browse Library
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((category) => (
            <Link
              key={category.id}
              to="/categories/$categoryId"
              params={{ categoryId: category.id }}
              className="group flex flex-col justify-between rounded-xl border border-stone-200 bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-stone-300 hover:shadow-md dark:border-stone-800 dark:bg-stone-900/70 dark:hover:border-stone-700"
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-base font-semibold text-stone-900 group-hover:text-stone-700 dark:text-stone-100 dark:group-hover:text-white">
                    {category.name}
                  </h2>
                  <span className="shrink-0 rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                    {category.book_count}{' '}
                    {category.book_count === 1 ? 'book' : 'books'}
                  </span>
                </div>
                {category.description && (
                  <p className="line-clamp-2 text-xs text-stone-500 dark:text-stone-400">
                    {category.description}
                  </p>
                )}
              </div>

              <span className="mt-4 text-xs font-medium text-stone-500 group-hover:text-stone-900 dark:text-stone-400 dark:group-hover:text-stone-100">
                View category →
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
