import { useEffect, useRef, useState } from 'react'
import type { ReadingProgress } from '../../types'

interface BookActionsMenuProps {
  readingStatus?: ReadingProgress['status'] | null
  isUpdatingStatus?: boolean
  hasPdfFile?: boolean
  highlightCount?: number
  isClearingHighlights?: boolean
  canDeleteBook?: boolean
  isDeletingBook?: boolean
  onMarkAsRead: () => void
  onMarkAsUnread: () => void
  onEditMetadata: () => void
  onSuggestMetadata: () => void
  onPickCoverPage: () => void
  onClearAllHighlights: () => void
  onDeleteBook: () => void
}

export function BookActionsMenu({
  readingStatus,
  isUpdatingStatus = false,
  hasPdfFile = false,
  highlightCount = 0,
  isClearingHighlights = false,
  canDeleteBook = false,
  isDeletingBook = false,
  onMarkAsRead,
  onMarkAsUnread,
  onEditMetadata,
  onSuggestMetadata,
  onPickCoverPage,
  onClearAllHighlights,
  onDeleteBook,
}: BookActionsMenuProps) {
  const [open, setOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) {
      return
    }

    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  const isRead = readingStatus === 'finished'
  const isUnread = !readingStatus || readingStatus === 'unread'

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Book actions"
        className="rounded-lg border border-stone-200 bg-white p-2 text-stone-600 hover:bg-stone-100 hover:text-stone-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-stone-400 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300 dark:hover:bg-stone-800 dark:hover:text-stone-100"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="currentColor"
          className="h-5 w-5"
          aria-hidden="true"
        >
          <circle cx="12" cy="5" r="1.75" />
          <circle cx="12" cy="12" r="1.75" />
          <circle cx="12" cy="19" r="1.75" />
        </svg>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-20 mt-2 w-56 origin-top-right rounded-lg border border-stone-200 bg-white py-1 shadow-lg dark:border-stone-800 dark:bg-stone-900"
        >
          <button
            type="button"
            role="menuitem"
            disabled={isRead || isUpdatingStatus}
            onClick={() => {
              setOpen(false)
              onMarkAsRead()
            }}
            className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm text-stone-700 hover:bg-stone-100 hover:text-stone-900 disabled:cursor-not-allowed disabled:opacity-45 dark:text-stone-200 dark:hover:bg-stone-800 dark:hover:text-white"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-4 w-4 text-stone-400"
              aria-hidden="true"
            >
              <path d="M20 6 9 17l-5-5" />
            </svg>
            Mark as read
          </button>

          <button
            type="button"
            role="menuitem"
            disabled={isUnread || isUpdatingStatus}
            onClick={() => {
              setOpen(false)
              onMarkAsUnread()
            }}
            className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm text-stone-700 hover:bg-stone-100 hover:text-stone-900 disabled:cursor-not-allowed disabled:opacity-45 dark:text-stone-200 dark:hover:bg-stone-800 dark:hover:text-white"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-4 w-4 text-stone-400"
              aria-hidden="true"
            >
              <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
              <path d="M3 3v5h5" />
            </svg>
            Mark as unread
          </button>

          <div className="my-1 border-t border-stone-200 dark:border-stone-800" />

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false)
              onEditMetadata()
            }}
            className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm text-stone-700 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-200 dark:hover:bg-stone-800 dark:hover:text-white"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-4 w-4 text-stone-400"
              aria-hidden="true"
            >
              <path d="M12 20h9" />
              <path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z" />
            </svg>
            Edit metadata
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false)
              onSuggestMetadata()
            }}
            className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm text-stone-700 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-200 dark:hover:bg-stone-800 dark:hover:text-white"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-4 w-4 text-stone-400"
              aria-hidden="true"
            >
              <path d="m21 21-4.34-4.34" />
              <circle cx="11" cy="11" r="8" />
            </svg>
            Edit from suggestions
          </button>

          {hasPdfFile && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false)
                onPickCoverPage()
              }}
              className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm text-stone-700 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-200 dark:hover:bg-stone-800 dark:hover:text-white"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4 w-4 text-stone-400"
                aria-hidden="true"
              >
                <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
                <circle cx="9" cy="9" r="2" />
                <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
              </svg>
              Set cover from page
            </button>
          )}

          <div className="my-1 border-t border-stone-200 dark:border-stone-800" />

          <button
            type="button"
            role="menuitem"
            disabled={highlightCount === 0 || isClearingHighlights}
            onClick={() => {
              setOpen(false)
              onClearAllHighlights()
            }}
            className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm text-red-600 hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-45 dark:text-red-400 dark:hover:bg-red-950/50 dark:hover:text-red-300"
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
              <path d="M3 6h18" />
              <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
              <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
            </svg>
            Clear all highlights
          </button>

          {canDeleteBook && (
            <button
              type="button"
              role="menuitem"
              disabled={isDeletingBook}
              onClick={() => {
                setOpen(false)
                onDeleteBook()
              }}
              className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm text-red-600 hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-45 dark:text-red-400 dark:hover:bg-red-950/50 dark:hover:text-red-300"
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
                <path d="M3 6h18" />
                <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                <line x1="10" x2="10" y1="11" y2="17" />
                <line x1="14" x2="14" y1="11" y2="17" />
              </svg>
              Delete book
            </button>
          )}
        </div>
      )}
    </div>
  )
}
