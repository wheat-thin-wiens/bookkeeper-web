import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { ApiRequestError, apiClient, unwrap } from '../../api'
import type {
  AuthStatus,
  CreateUserRequest,
  CredentialsRequest,
  UpdateUserRequest,
  User,
} from '../../types'
import { uploadQueueStore } from '../ingest/uploadQueueStore'

export const authKeys = {
  all: ['auth'] as const,
  status: () => [...authKeys.all, 'status'] as const,
  me: () => [...authKeys.all, 'me'] as const,
  users: () => [...authKeys.all, 'users'] as const,
}

export function authStatusQueryOptions() {
  return queryOptions({
    queryKey: authKeys.status(),
    queryFn: async (): Promise<AuthStatus> => {
      return unwrap(await apiClient.GET('/auth/status'))
    },
    staleTime: 60_000,
  })
}

export function currentUserQueryOptions() {
  return queryOptions({
    queryKey: authKeys.me(),
    queryFn: async (): Promise<User | null> => {
      const result = await apiClient.GET('/auth/me')
      if (result.response.status === 401) {
        return null
      }
      return unwrap(result)
    },
    staleTime: 60_000,
  })
}

export function useAuthStatus() {
  return useQuery(authStatusQueryOptions())
}

export function useCurrentUser(enabled = true) {
  return useQuery({
    ...currentUserQueryOptions(),
    enabled,
  })
}

export function useLoginMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (body: CredentialsRequest): Promise<User> => {
      return unwrap(await apiClient.POST('/auth/login', { body }))
    },
    onSuccess: (user) => {
      queryClient.setQueryData<User | null>(authKeys.me(), user)
    },
  })
}

export function useSetupAdminMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (body: CredentialsRequest): Promise<User> => {
      return unwrap(await apiClient.POST('/auth/setup', { body }))
    },
    onSuccess: (user) => {
      queryClient.setQueryData<User | null>(authKeys.me(), user)
      queryClient.setQueryData<AuthStatus>(authKeys.status(), {
        needs_setup: false,
      })
    },
    onError: (error) => {
      if (error instanceof ApiRequestError && error.status === 409) {
        void queryClient.invalidateQueries({ queryKey: authKeys.status() })
      }
    },
  })
}

export function useLogoutMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (): Promise<void> => {
      unwrap(await apiClient.POST('/auth/logout'))
    },
    onSuccess: () => {
      uploadQueueStore.reset()
      queryClient.setQueryData<User | null>(authKeys.me(), null)
      queryClient.removeQueries({
        predicate: (query) => query.queryKey[0] !== authKeys.all[0],
      })
      void queryClient.invalidateQueries({ queryKey: authKeys.status() })
    },
  })
}

export function usersListQueryOptions() {
  return queryOptions({
    queryKey: authKeys.users(),
    queryFn: async (): Promise<User[]> => {
      const result = unwrap(await apiClient.GET('/auth/users'))
      return result.items
    },
  })
}

export function useUsers(enabled = true) {
  return useQuery({
    ...usersListQueryOptions(),
    enabled,
  })
}

export function useCreateUserMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (body: CreateUserRequest): Promise<User> => {
      return unwrap(await apiClient.POST('/auth/users', { body }))
    },
    onSuccess: (created) => {
      queryClient.setQueryData<User[]>(authKeys.users(), (prev) =>
        prev ? [...prev, created] : [created],
      )
      void queryClient.invalidateQueries({ queryKey: authKeys.users() })
    },
  })
}

export function useUpdateUserMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      userId,
      body,
    }: {
      userId: string
      body: UpdateUserRequest
    }): Promise<User> => {
      return unwrap(
        await apiClient.PATCH('/auth/users/{id}', {
          params: { path: { id: userId } },
          body,
        }),
      )
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<User[]>(authKeys.users(), (prev) =>
        prev
          ? prev.map((user) => (user.id === updated.id ? updated : user))
          : undefined,
      )
      queryClient.setQueryData<User | null>(authKeys.me(), (current) =>
        current && current.id === updated.id ? updated : current,
      )
    },
  })
}

export function useDeleteUserMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (userId: string): Promise<void> => {
      unwrap(
        await apiClient.DELETE('/auth/users/{id}', {
          params: { path: { id: userId } },
        }),
      )
    },
    onSuccess: (_data, userId) => {
      queryClient.setQueryData<User[]>(authKeys.users(), (prev) =>
        prev ? prev.filter((user) => user.id !== userId) : undefined,
      )
    },
  })
}
