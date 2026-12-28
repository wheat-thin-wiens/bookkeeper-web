import { RouterProvider } from '@tanstack/react-router'
import { getApiErrorMessage } from './api'
import { ThemeToggle } from './components/ThemeToggle'
import { resolveAuthGateState } from './features/auth/authGate'
import { LoginPage } from './features/auth/LoginPage'
import { useAuthStatus, useCurrentUser } from './features/auth/queries'
import { router } from './router'

function StatusMessage({ message }: { message: string }) {
  return (
    <div className="relative flex min-h-screen items-center justify-center bg-stone-50 px-4 text-sm text-stone-500 dark:bg-stone-950 dark:text-stone-400">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      {message}
    </div>
  )
}

function StatusError({
  title,
  error,
  onRetry,
}: {
  title: string
  error: unknown
  onRetry: () => void
}) {
  return (
    <div className="relative flex min-h-screen items-center justify-center bg-stone-50 px-4 text-stone-900 dark:bg-stone-950 dark:text-stone-100">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-sm rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
        <p className="font-medium">{title}</p>
        <p className="mt-1 text-red-600 dark:text-red-400">
          {getApiErrorMessage(error)}
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 rounded-md bg-red-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-800 dark:bg-red-800 dark:hover:bg-red-700"
        >
          Retry
        </button>
      </div>
    </div>
  )
}

export function App() {
  const authStatus = useAuthStatus()
  const needsSetup = authStatus.data?.needs_setup === true
  const currentUser = useCurrentUser(authStatus.isSuccess && !needsSetup)

  const state = resolveAuthGateState({
    authStatusPending: authStatus.isPending,
    authStatusError: authStatus.isError,
    authStatus: authStatus.data,
    currentUserPending: currentUser.isPending,
    currentUserError: currentUser.isError,
    currentUser: currentUser.data,
  })

  switch (state) {
    case 'checking-server':
      return <StatusMessage message="Checking server…" />
    case 'server-error':
      return (
        <StatusError
          title="Unable to reach Bookkeeper server"
          error={authStatus.error}
          onRetry={() => void authStatus.refetch()}
        />
      )
    case 'setup':
      return <LoginPage key="setup" mode="setup" />
    case 'checking-session':
      return <StatusMessage message="Checking session…" />
    case 'session-error':
      return (
        <StatusError
          title="Unable to verify session"
          error={currentUser.error}
          onRetry={() => void currentUser.refetch()}
        />
      )
    case 'login':
      return <LoginPage key="login" mode="login" />
    case 'authenticated':
      return <RouterProvider router={router} />
  }
}
