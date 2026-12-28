import { useEffect, useRef, useState, type FormEvent } from 'react'
import { getApiErrorMessage } from '../../api'
import {
  useAddBookToShelfMutation,
  useBookShelves,
  useCreateShelfMutation,
  useRemoveBookFromShelfMutation,
  useShelves,
} from './queries'

interface BookCategoriesButtonProps {
  bookId: string
}

export function BookCategoriesButton({ bookId }: BookCategoriesButtonProps) {
  const shelvesQuery = useShelves()
  const bookShelvesQuery = useBookShelves(bookId)
  const createShelfMutation = useCreateShelfMutation()
  const addBookMutation = useAddBookToShelfMutation(bookId)
  const removeBookMutation = useRemoveBookFromShelfMutation(bookId)

  const [open, setOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [newCategoryName, setNewCategoryName] = useState('')
  const [togglingShelfId, setTogglingShelfId] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) {
      return
    }

    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false)
        setCreating(false)
        setErrorMessage(null)
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false)
        setCreating(false)
        setErrorMessage(null)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  const allShelves = shelvesQuery.data ?? []
  const assignedIds = new Set((bookShelvesQuery.data ?? []).map((s) => s.id))
  const assignedCount = assignedIds.size

  async function handleToggleCategory(shelfId: string, isAssigned: boolean) {
    if (togglingShelfId !== null) {
      return
    }
    setTogglingShelfId(shelfId)
    setErrorMessage(null)
    try {
      if (isAssigned) {
        await removeBookMutation.mutateAsync(shelfId)
      } else {
        await addBookMutation.mutateAsync(shelfId)
      }
    } catch (err) {
      setErrorMessage(getApiErrorMessage(err, 'Unable to update category'))
    } finally {
      setTogglingShelfId(null)
    }
  }

  async function handleCreateCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = newCategoryName.trim()
    if (!trimmed) {
      setErrorMessage('Category name is required.')
      return
    }

    setErrorMessage(null)
    try {
      const created = await createShelfMutation.mutateAsync({ name: trimmed })
      await addBookMutation.mutateAsync(created.id)
      setNewCategoryName('')
      setCreating(false)
    } catch (err) {
      setErrorMessage(getApiErrorMessage(err, 'Unable to create category'))
    }
  }

  const isCreatingPending =
    createShelfMutation.isPending ||
    (creating && addBookMutation.isPending)

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => !prev)
          setErrorMessage(null)
        }}
        aria-haspopup="menu"
        aria-expanded={open}
        className={
          assignedCount > 0
            ? 'inline-flex items-center gap-2 rounded-lg border border-stone-400 bg-stone-100 px-4 py-2.5 text-sm font-medium text-stone-900 hover:bg-stone-200 dark:border-stone-600 dark:bg-stone-800 dark:text-stone-100 dark:hover:bg-stone-700'
            : 'inline-flex items-center gap-2 rounded-lg border border-stone-300 bg-white px-4 py-2.5 text-sm font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800'
        }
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
          <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />
        </svg>
        Categories
        {assignedCount > 0 && (
          <span className="rounded-full bg-stone-900 px-1.5 py-0.5 text-[11px] font-semibold leading-none text-white dark:bg-stone-100 dark:text-stone-900">
            {assignedCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute left-0 z-30 mt-2 w-72 overflow-hidden rounded-xl border border-stone-200 bg-white shadow-lg dark:border-stone-800 dark:bg-stone-900"
        >
          {/* Pinned top action: Create new category */}
          <div className="border-b border-stone-200 bg-stone-50 p-2 dark:border-stone-800 dark:bg-stone-900">
            {creating ? (
              <form
                onSubmit={(e) => void handleCreateCategory(e)}
                className="space-y-2"
              >
                <input
                  type="text"
                  autoFocus
                  placeholder="New category name"
                  disabled={isCreatingPending}
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  className="block w-full rounded-md border border-stone-300 bg-white px-2.5 py-1.5 text-xs text-stone-900 placeholder:text-stone-400 focus:border-stone-500 focus:outline-none focus:ring-1 focus:ring-stone-500 disabled:bg-stone-100 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100 dark:placeholder:text-stone-500 dark:focus:border-stone-400 dark:focus:ring-stone-400 dark:disabled:bg-stone-800"
                />
                <div className="flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    disabled={isCreatingPending}
                    onClick={() => {
                      setCreating(false)
                      setNewCategoryName('')
                      setErrorMessage(null)
                    }}
                    className="rounded-md px-2.5 py-1 text-xs font-medium text-stone-600 hover:bg-stone-200 dark:text-stone-400 dark:hover:bg-stone-800"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isCreatingPending}
                    className="rounded-md bg-stone-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-stone-800 disabled:opacity-60 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-200"
                  >
                    {isCreatingPending ? 'Creating…' : 'Create & add'}
                  </button>
                </div>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setCreating(true)
                  setErrorMessage(null)
                }}
                className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-stone-800 hover:bg-stone-200/70 dark:text-stone-100 dark:hover:bg-stone-800"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-3.5 w-3.5"
                  aria-hidden="true"
                >
                  <path d="M5 12h14" />
                  <path d="M12 5v14" />
                </svg>
                New category
              </button>
            )}
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="border-b border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
            >
              {errorMessage}
            </div>
          )}

          {/* Scrollable categories list */}
          <div className="max-h-60 overflow-y-auto py-1">
            {shelvesQuery.isPending || bookShelvesQuery.isPending ? (
              <div className="px-3 py-4 text-center text-xs text-stone-500 dark:text-stone-400">
                Loading categories…
              </div>
            ) : shelvesQuery.isError ? (
              <div className="px-3 py-3 text-xs text-red-600 dark:text-red-400">
                {getApiErrorMessage(shelvesQuery.error)}
              </div>
            ) : allShelves.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-stone-500 dark:text-stone-400">
                No categories yet. Create one above.
              </div>
            ) : (
              allShelves.map((shelf) => {
                const isAssigned = assignedIds.has(shelf.id)
                const isToggling = togglingShelfId === shelf.id
                return (
                  <button
                    key={shelf.id}
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={isAssigned}
                    disabled={togglingShelfId !== null}
                    onClick={() =>
                      void handleToggleCategory(shelf.id, isAssigned)
                    }
                    className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm text-stone-700 hover:bg-stone-100 disabled:opacity-60 dark:text-stone-200 dark:hover:bg-stone-800"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                          isAssigned
                            ? 'border-stone-900 bg-stone-900 text-white dark:border-stone-100 dark:bg-stone-100 dark:text-stone-900'
                            : 'border-stone-300 bg-white dark:border-stone-600 dark:bg-stone-950'
                        }`}
                      >
                        {isAssigned && (
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="3"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="h-3 w-3"
                          >
                            <path d="M20 6 9 17l-5-5" />
                          </svg>
                        )}
                      </span>
                      <span className="truncate">{shelf.name}</span>
                    </span>
                    <span className="shrink-0 text-xs text-stone-400 dark:text-stone-500">
                      {isToggling ? '…' : shelf.book_count}
                    </span>
                  </button>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}
