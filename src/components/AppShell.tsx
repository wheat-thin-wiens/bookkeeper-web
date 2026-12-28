import { Link, Outlet } from '@tanstack/react-router'
import { useCurrentUser, useLogoutMutation } from '../features/auth/queries'
import { useShelves } from '../features/book/queries'
import { ThemeToggle } from './ThemeToggle'

export function AppShell() {
  const { data: user } = useCurrentUser()
  const { data: shelves } = useShelves()
  const logoutMutation = useLogoutMutation()
  const hasCategories = (shelves?.length ?? 0) > 0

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
              className="hover:text-stone-900 dark:hover:text-stone-100 [&.active]:text-stone-950 dark:[&.active]:text-white"
            >
              Upload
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
