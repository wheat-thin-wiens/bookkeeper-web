import { useEffect, useState, type FormEvent } from 'react'
import { getApiErrorMessage } from '../../api'
import type { UpdateUserRequest, User } from '../../types'
import {
  useCreateUserMutation,
  useDeleteUserMutation,
  useUpdateUserMutation,
} from './queries'

const INPUT_CLASS =
  'block w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-stone-500 focus:outline-none focus:ring-1 focus:ring-stone-500 disabled:bg-stone-100 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100 dark:placeholder:text-stone-500 dark:focus:border-stone-400 dark:focus:ring-stone-400 dark:disabled:bg-stone-800'

interface CreateUserModalProps {
  onClose: () => void
}

export function CreateUserModal({ onClose }: CreateUserModalProps) {
  const createUserMutation = useCreateUserMutation()

  const [username, setUsername] = useState('')
  const [role, setRole] = useState<User['role']>('user')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [validationError, setValidationError] = useState<string | null>(null)

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !createUserMutation.isPending) {
        onClose()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [createUserMutation.isPending, onClose])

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
    if (password !== confirmPassword) {
      setValidationError('Passwords do not match.')
      return
    }

    createUserMutation.mutate(
      { username: trimmedUsername, password, role },
      { onSuccess: () => onClose() },
    )
  }

  const errorMessage =
    validationError ??
    (createUserMutation.isError
      ? getApiErrorMessage(createUserMutation.error)
      : null)

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-user-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/70 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-xl border border-stone-200 bg-white shadow-xl dark:border-stone-800 dark:bg-stone-900">
        <div className="flex items-center justify-between border-b border-stone-200 px-6 py-4 dark:border-stone-800">
          <h2
            id="create-user-title"
            className="text-lg font-semibold text-stone-900 dark:text-stone-100"
          >
            Create user
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={createUserMutation.isPending}
            aria-label="Close modal"
            className="rounded-md p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-900 disabled:opacity-50 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6" noValidate>
          <div className="space-y-1.5">
            <label
              htmlFor="new-user-username"
              className="block text-xs font-medium text-stone-700 dark:text-stone-300"
            >
              Username
            </label>
            <input
              id="new-user-username"
              type="text"
              autoFocus
              required
              disabled={createUserMutation.isPending}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="new-user-role"
              className="block text-xs font-medium text-stone-700 dark:text-stone-300"
            >
              Role
            </label>
            <select
              id="new-user-role"
              disabled={createUserMutation.isPending}
              value={role}
              onChange={(e) => setRole(e.target.value as User['role'])}
              className={INPUT_CLASS}
            >
              <option value="user">User</option>
              <option value="admin">Admin</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="new-user-password"
              className="block text-xs font-medium text-stone-700 dark:text-stone-300"
            >
              Password
            </label>
            <input
              id="new-user-password"
              type="password"
              autoComplete="new-password"
              required
              disabled={createUserMutation.isPending}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="new-user-confirm-password"
              className="block text-xs font-medium text-stone-700 dark:text-stone-300"
            >
              Confirm password
            </label>
            <input
              id="new-user-confirm-password"
              type="password"
              autoComplete="new-password"
              required
              disabled={createUserMutation.isPending}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
            >
              {errorMessage}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={createUserMutation.isPending}
              className="rounded-md border border-stone-300 bg-white px-3.5 py-1.5 text-sm font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createUserMutation.isPending}
              className="rounded-md bg-stone-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-200"
            >
              {createUserMutation.isPending ? 'Creating…' : 'Create user'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

interface EditUserModalProps {
  user: User
  isSelf: boolean
  onClose: () => void
}

export function EditUserModal({ user, isSelf, onClose }: EditUserModalProps) {
  const updateUserMutation = useUpdateUserMutation()

  const [role, setRole] = useState<User['role']>(user.role)
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [validationError, setValidationError] = useState<string | null>(null)

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !updateUserMutation.isPending) {
        onClose()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose, updateUserMutation.isPending])

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setValidationError(null)

    const body: UpdateUserRequest = {}
    if (role !== user.role) {
      body.role = role
    }
    if (password.length > 0) {
      if (password !== confirmPassword) {
        setValidationError('Passwords do not match.')
        return
      }
      body.password = password
    }

    if (body.role === undefined && body.password === undefined) {
      onClose()
      return
    }

    updateUserMutation.mutate(
      { userId: user.id, body },
      { onSuccess: () => onClose() },
    )
  }

  const errorMessage =
    validationError ??
    (updateUserMutation.isError
      ? getApiErrorMessage(updateUserMutation.error)
      : null)

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-user-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/70 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-xl border border-stone-200 bg-white shadow-xl dark:border-stone-800 dark:bg-stone-900">
        <div className="flex items-center justify-between border-b border-stone-200 px-6 py-4 dark:border-stone-800">
          <div>
            <h2
              id="edit-user-title"
              className="text-lg font-semibold text-stone-900 dark:text-stone-100"
            >
              Edit user
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {user.username}
              {isSelf ? ' (you)' : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={updateUserMutation.isPending}
            aria-label="Close modal"
            className="rounded-md p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-900 disabled:opacity-50 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6" noValidate>
          <div className="space-y-1.5">
            <label
              htmlFor="edit-user-role"
              className="block text-xs font-medium text-stone-700 dark:text-stone-300"
            >
              Role
            </label>
            <select
              id="edit-user-role"
              disabled={updateUserMutation.isPending}
              value={role}
              onChange={(e) => setRole(e.target.value as User['role'])}
              className={INPUT_CLASS}
            >
              <option value="user">User</option>
              <option value="admin">Admin</option>
            </select>
          </div>

          <div className="space-y-3 border-t border-stone-200 pt-4 dark:border-stone-800">
            <p className="text-xs font-medium text-stone-600 dark:text-stone-400">
              Reset password (leave blank to keep current password)
            </p>
            <div className="space-y-1.5">
              <label
                htmlFor="edit-user-password"
                className="block text-xs font-medium text-stone-700 dark:text-stone-300"
              >
                New password
              </label>
              <input
                id="edit-user-password"
                type="password"
                autoComplete="new-password"
                disabled={updateUserMutation.isPending}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="edit-user-confirm-password"
                className="block text-xs font-medium text-stone-700 dark:text-stone-300"
              >
                Confirm new password
              </label>
              <input
                id="edit-user-confirm-password"
                type="password"
                autoComplete="new-password"
                disabled={updateUserMutation.isPending}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
            >
              {errorMessage}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={updateUserMutation.isPending}
              className="rounded-md border border-stone-300 bg-white px-3.5 py-1.5 text-sm font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={updateUserMutation.isPending}
              className="rounded-md bg-stone-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-200"
            >
              {updateUserMutation.isPending ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

interface DeleteUserModalProps {
  user: User
  onClose: () => void
}

export function DeleteUserModal({ user, onClose }: DeleteUserModalProps) {
  const deleteUserMutation = useDeleteUserMutation()

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !deleteUserMutation.isPending) {
        onClose()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [deleteUserMutation.isPending, onClose])

  function handleConfirm() {
    deleteUserMutation.mutate(user.id, {
      onSuccess: () => onClose(),
    })
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-user-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/70 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-sm rounded-xl border border-stone-200 bg-white p-6 shadow-xl dark:border-stone-800 dark:bg-stone-900">
        <h2
          id="delete-user-title"
          className="text-lg font-semibold text-stone-900 dark:text-stone-100"
        >
          Delete user
        </h2>
        <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">
          Are you sure you want to delete{' '}
          <span className="font-semibold text-stone-900 dark:text-stone-100">
            {user.username}
          </span>
          ? Their sessions, reading progress, shelves, and annotations will be
          removed.
        </p>

        {deleteUserMutation.isError && (
          <div
            role="alert"
            className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
          >
            {getApiErrorMessage(deleteUserMutation.error)}
          </div>
        )}

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={deleteUserMutation.isPending}
            className="rounded-md border border-stone-300 bg-white px-3.5 py-1.5 text-sm font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={deleteUserMutation.isPending}
            className="rounded-md bg-red-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-red-700 dark:hover:bg-red-600"
          >
            {deleteUserMutation.isPending ? 'Deleting…' : 'Delete user'}
          </button>
        </div>
      </div>
    </div>
  )
}
