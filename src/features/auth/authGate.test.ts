import { describe, expect, it } from 'vitest'
import type { User } from '../../types'
import { resolveAuthGateState, validateAuthForm } from './authGate'

const sampleAdmin: User = {
  id: 'user-1',
  username: 'admin',
  role: 'admin',
  created_at: '2026-01-01T00:00:00Z',
}

describe('resolveAuthGateState', () => {
  it('checks server status before checking session', () => {
    expect(
      resolveAuthGateState({
        authStatusPending: true,
        authStatusError: false,
        authStatus: undefined,
        currentUserPending: true,
        currentUserError: false,
        currentUser: undefined,
      }),
    ).toBe('checking-server')
  })

  it('reports server-error when /auth/status fails', () => {
    expect(
      resolveAuthGateState({
        authStatusPending: false,
        authStatusError: true,
        authStatus: undefined,
        currentUserPending: false,
        currentUserError: false,
        currentUser: undefined,
      }),
    ).toBe('server-error')
  })

  it('prompts for admin setup whenever needs_setup is true, regardless of user state', () => {
    expect(
      resolveAuthGateState({
        authStatusPending: false,
        authStatusError: false,
        authStatus: { needs_setup: true },
        currentUserPending: true,
        currentUserError: false,
        currentUser: undefined,
      }),
    ).toBe('setup')

    expect(
      resolveAuthGateState({
        authStatusPending: false,
        authStatusError: false,
        authStatus: { needs_setup: true },
        currentUserPending: false,
        currentUserError: false,
        currentUser: sampleAdmin,
      }),
    ).toBe('setup')
  })

  it('checks session after confirming users exist', () => {
    expect(
      resolveAuthGateState({
        authStatusPending: false,
        authStatusError: false,
        authStatus: { needs_setup: false },
        currentUserPending: true,
        currentUserError: false,
        currentUser: undefined,
      }),
    ).toBe('checking-session')
  })

  it('reports session-error when /auth/me fails with a non-401 error', () => {
    expect(
      resolveAuthGateState({
        authStatusPending: false,
        authStatusError: false,
        authStatus: { needs_setup: false },
        currentUserPending: false,
        currentUserError: true,
        currentUser: undefined,
      }),
    ).toBe('session-error')
  })

  it('shows login when users exist and no session is active', () => {
    expect(
      resolveAuthGateState({
        authStatusPending: false,
        authStatusError: false,
        authStatus: { needs_setup: false },
        currentUserPending: false,
        currentUserError: false,
        currentUser: null,
      }),
    ).toBe('login')
  })

  it('shows authenticated app when users exist and a session is active', () => {
    expect(
      resolveAuthGateState({
        authStatusPending: false,
        authStatusError: false,
        authStatus: { needs_setup: false },
        currentUserPending: false,
        currentUserError: false,
        currentUser: sampleAdmin,
      }),
    ).toBe('authenticated')
  })
})

describe('validateAuthForm', () => {
  it('requires a non-empty username', () => {
    expect(
      validateAuthForm('setup', {
        username: '   ',
        password: 'secret',
        confirmPassword: 'secret',
      }),
    ).toBe('Username is required.')
  })

  it('requires a password', () => {
    expect(
      validateAuthForm('setup', {
        username: 'admin',
        password: '',
        confirmPassword: '',
      }),
    ).toBe('Password is required.')
  })

  it('requires matching password confirmation in setup mode', () => {
    expect(
      validateAuthForm('setup', {
        username: 'admin',
        password: 'secret',
        confirmPassword: 'different',
      }),
    ).toBe('Passwords do not match.')

    expect(
      validateAuthForm('setup', {
        username: 'admin',
        password: 'secret',
        confirmPassword: 'secret',
      }),
    ).toBeNull()
  })

  it('ignores confirmPassword in login mode', () => {
    expect(
      validateAuthForm('login', {
        username: 'admin',
        password: 'secret',
        confirmPassword: '',
      }),
    ).toBeNull()
  })
})
