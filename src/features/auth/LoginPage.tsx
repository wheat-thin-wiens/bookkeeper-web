import { useState, type FormEvent } from 'react'
import { getApiErrorMessage } from '../../api'
import { ThemeToggle } from '../../components/ThemeToggle'
import {
  useAuthStatus,
  useLoginMutation,
  useSetupAdminMutation,
} from './queries'

export function LoginPage() {
  const authStatus = useAuthStatus()
  const loginMutation = useLoginMutation()
  const setupAdminMutation = useSetupAdminMutation()

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [validationError, setValidationError] = useState<string | null>(null)

  const needsSetup = authStatus.data?.needs_setup ?? false
  const activeMutation = needsSetup ? setupAdminMutation : loginMutation

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setValidationError(null)

    const trimmedUsername = username.trim()
    if (!trimmedUsername) {
      setValidationError('Username is required.')
      return
    }
    if (!password) {
      setValidationError('Password is required.')
      return
    }
    if (needsSetup && password !== confirmPassword) {
      setValidationError('Passwords do not match.')
      return
    }

    activeMutation.mutate({ username: trimmedUsername, password })
  }

  const serverError = activeMutation.isError
    ? getApiErrorMessage(activeMutation.error)
    : null
  const errorMessage = validationError ?? serverError

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-stone-50 px-4 text-stone-900 dark:bg-stone-950 dark:text-stone-100">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>

      {authStatus.isPending ? (
        <div className="text-center text-sm text-stone-500 dark:text-stone-400">
          Checking server…
        </div>
      ) : authStatus.isError ? (
        <div className="w-full max-w-sm rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
          <p className="font-medium">Unable to reach Bookkeeper server</p>
          <p className="mt-1 text-red-600 dark:text-red-400">
            {getApiErrorMessage(authStatus.error)}
          </p>
          <button
            type="button"
            onClick={() => void authStatus.refetch()}
            className="mt-3 rounded-md bg-red-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-800 dark:bg-red-800 dark:hover:bg-red-700"
          >
            Retry
          </button>
        </div>
      ) : (
        <div className="w-full max-w-sm rounded-xl border border-stone-200 bg-white p-6 shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <div className="space-y-1">
            <h1 className="text-xl font-semibold tracking-tight text-stone-900 dark:text-stone-100">
              {needsSetup ? 'Create admin account' : 'Sign in to Bookkeeper'}
            </h1>
            <p className="text-sm text-stone-600 dark:text-stone-400">
              {needsSetup
                ? 'Set up the initial administrator account to get started.'
                : 'Enter your username and password to access your library.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            <div className="space-y-1.5">
              <label
                htmlFor="username"
                className="block text-sm font-medium text-stone-700 dark:text-stone-300"
              >
                Username
              </label>
              <input
                id="username"
                name="username"
                type="text"
                autoComplete="username"
                autoFocus
                required
                disabled={activeMutation.isPending}
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                className="block w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-stone-500 focus:outline-none focus:ring-1 focus:ring-stone-500 disabled:bg-stone-100 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100 dark:placeholder:text-stone-500 dark:focus:border-stone-400 dark:focus:ring-stone-400 dark:disabled:bg-stone-800"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="password"
                className="block text-sm font-medium text-stone-700 dark:text-stone-300"
              >
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete={needsSetup ? 'new-password' : 'current-password'}
                required
                disabled={activeMutation.isPending}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="block w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-stone-500 focus:outline-none focus:ring-1 focus:ring-stone-500 disabled:bg-stone-100 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100 dark:placeholder:text-stone-500 dark:focus:border-stone-400 dark:focus:ring-stone-400 dark:disabled:bg-stone-800"
              />
            </div>

            {needsSetup && (
              <div className="space-y-1.5">
                <label
                  htmlFor="confirm-password"
                  className="block text-sm font-medium text-stone-700 dark:text-stone-300"
                >
                  Confirm password
                </label>
                <input
                  id="confirm-password"
                  name="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  required
                  disabled={activeMutation.isPending}
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  className="block w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-stone-500 focus:outline-none focus:ring-1 focus:ring-stone-500 disabled:bg-stone-100 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100 dark:placeholder:text-stone-500 dark:focus:border-stone-400 dark:focus:ring-stone-400 dark:disabled:bg-stone-800"
                />
              </div>
            )}

            {errorMessage && (
              <div
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
              >
                {errorMessage}
              </div>
            )}

            <button
              type="submit"
              disabled={activeMutation.isPending}
              className="w-full rounded-md bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-800 focus:outline-none focus:ring-2 focus:ring-stone-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-200 dark:focus:ring-stone-400 dark:focus:ring-offset-stone-900"
            >
              {activeMutation.isPending
                ? needsSetup
                  ? 'Creating account…'
                  : 'Signing in…'
                : needsSetup
                  ? 'Create admin account'
                  : 'Sign in'}
            </button>
          </form>
        </div>
      )}
    </div>
  )
}
