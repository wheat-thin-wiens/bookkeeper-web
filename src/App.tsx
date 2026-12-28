import { RouterProvider } from '@tanstack/react-router'
import { LoginPage } from './features/auth/LoginPage'
import { useCurrentUser } from './features/auth/queries'
import { router } from './router'

export function App() {
  const { data: user, isPending } = useCurrentUser()

  if (isPending) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-stone-50 text-sm text-stone-500 dark:bg-stone-950 dark:text-stone-400">
        Checking session…
      </div>
    )
  }

  return user ? <RouterProvider router={router} /> : <LoginPage />
}
