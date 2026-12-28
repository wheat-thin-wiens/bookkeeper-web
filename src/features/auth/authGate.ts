import type { AuthStatus, User } from '../../types'

export type AuthMode = 'setup' | 'login'

export type AuthGateState =
  | 'checking-server'
  | 'server-error'
  | 'setup'
  | 'checking-session'
  | 'session-error'
  | 'login'
  | 'authenticated'

export interface AuthGateInput {
  authStatusPending: boolean
  authStatusError: boolean
  authStatus: AuthStatus | undefined
  currentUserPending: boolean
  currentUserError: boolean
  currentUser: User | null | undefined
}

export function resolveAuthGateState(input: AuthGateInput): AuthGateState {
  if (input.authStatusPending) {
    return 'checking-server'
  }
  if (input.authStatusError || !input.authStatus) {
    return 'server-error'
  }
  if (input.authStatus.needs_setup) {
    return 'setup'
  }
  if (input.currentUserPending) {
    return 'checking-session'
  }
  if (input.currentUserError) {
    return 'session-error'
  }
  return input.currentUser ? 'authenticated' : 'login'
}

export function validateAuthForm(
  mode: AuthMode,
  values: { username: string; password: string; confirmPassword: string },
): string | null {
  if (!values.username.trim()) {
    return 'Username is required.'
  }
  if (!values.password) {
    return 'Password is required.'
  }
  if (mode === 'setup' && values.password !== values.confirmPassword) {
    return 'Passwords do not match.'
  }
  return null
}
