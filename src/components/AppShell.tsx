import { Link, Outlet } from '@tanstack/react-router'
import { useCurrentUser, useLogoutMutation } from '../features/auth/queries'
import { useShelves } from '../features/book/queries'
import { useUploadQueue } from '../features/ingest/uploadQueueStore'
import { ThemeToggle } from './ThemeToggle'

export function AppShell() {
  const { data: user } = useCurrentUser()
  const { data: shelves } = useShelves()
  const logoutMutation = useLogoutMutation()
  const uploadQueue = useUploadQueue()
  const hasCategories = (shelves?.length ?? 0) > 0
  const activeUploadCount = uploadQueue.items.filter(
    (item) => item.status === 'queued' || item.status === 'uploading',
  ).length
  const attentionUploadCount =
    uploadQueue.items.filter((item) => item.status === 'conflict').length +
    uploadQueue.highlightPrompts.length

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 dark:bg-stone-950 dark:text-stone-100">
      <header className="border-b border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link to="/" className="text-lg font-semibold tracking-tight">
            Bookkeeper
          </Link>
          <nav className="flex items-center gap-4 text-sm font-medium text-stone-600 dark:text-stone-400">
            <Link
              to="/"
              activeOptions={{ exact: true }}
              className="hover:text-stone-900 dark:hover:text-stone-100 [&.active]:text-stone-950 dark:[&.active]:text-white"
            >
              Home
            </Link>
            <Link
              to="/library"
              className="hover:text-stone-900 dark:hover:text-stone-100 [&.active]:text-stone-950 dark:[&.active]:text-white"
            >
              Library
            </Link>
            {hasCategories && (
              <Link
                to="/categories"
                className="hover:text-stone-900 dark:hover:text-stone-100 [&.active]:text-stone-950 dark:[&.active]:text-white"
              >
                Categories
              </Link>
            )}
            <Link
              to="/upload"
              className="inline-flex items-center gap-1.5 hover:text-stone-900 dark:hover:text-stone-100 [&.active]:text-stone-950 dark:[&.active]:text-white"
            >
              <span>Upload</span>
              {activeUploadCount > 0 ? (
                <span
                  aria-label={`${activeUploadCount} uploads in progress`}
                  className="rounded-full bg-sky-100 px-1.5 py-0.5 text-[10px] leading-none font-semibold text-sky-800 dark:bg-sky-950/80 dark:text-sky-300"
                >
                  {activeUploadCount}
                </span>
              ) : attentionUploadCount > 0 ? (
                <span
                  aria-label={`${attentionUploadCount} uploads need review`}
                  className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] leading-none font-semibold text-amber-800 dark:bg-amber-950/80 dark:text-amber-300"
                >
                  {attentionUploadCount}
                </span>
              ) : null}
            </Link>
            {user?.role === 'admin' && (
              <Link
                to="/users"
                className="hover:text-stone-900 dark:hover:text-stone-100 [&.active]:text-stone-950 dark:[&.active]:text-white"
              >
                Users
              </Link>
            )}
            {user && (
              <div className="flex items-center gap-3 border-l border-stone-200 pl-4 dark:border-stone-800">
                <span className="text-stone-500 dark:text-stone-400">
                  {user.username}
                </span>
                <button
                  type="button"
                  onClick={() => logoutMutation.mutate()}
                  disabled={logoutMutation.isPending}
                  className="text-stone-600 hover:text-stone-900 disabled:opacity-50 dark:text-stone-400 dark:hover:text-stone-100"
                >
                  Sign out
                </button>
              </div>
            )}
            <ThemeToggle />
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  )
}
