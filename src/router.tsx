import type { QueryClient } from '@tanstack/react-query'
import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  lazyRouteComponent,
  redirect,
} from '@tanstack/react-router'
import { AppShell } from './components/AppShell'
import { UsersPage } from './features/auth/UsersPage'
import { BookDetailPage } from './features/book/BookDetailPage'
import { IngestPage } from './features/ingest/IngestPage'
import { CategoriesPage } from './features/library/CategoriesPage'
import { CategoryDetailPage } from './features/library/CategoryDetailPage'
import { HomePage } from './features/library/HomePage'
import { LibraryPage } from './features/library/LibraryPage'
import { queryClient } from './queryClient'

export interface RouterContext {
  queryClient: QueryClient
}

const rootRoute = createRootRouteWithContext<RouterContext>()({
  component: AppShell,
})

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: HomePage,
})

const libraryRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/library',
  component: LibraryPage,
})

const categoriesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/categories',
  component: CategoriesPage,
})

const categoryDetailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/categories/$categoryId',
  component: CategoryDetailPage,
})

const bookDetailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/books/$bookId',
  component: BookDetailPage,
})

const readerRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/books/$bookId/read',
  component: lazyRouteComponent(
    () => import('./features/reader/ReaderPage'),
    'ReaderPage',
  ),
})

const ingestRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/upload',
  component: IngestPage,
})

const usersRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/users',
  component: UsersPage,
})

const loginRedirectRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login',
  beforeLoad: () => {
    throw redirect({ to: '/' })
  },
})

const routeTree = rootRoute.addChildren([
  indexRoute,
  libraryRoute,
  categoriesRoute,
  categoryDetailRoute,
  bookDetailRoute,
  readerRoute,
  ingestRoute,
  usersRoute,
  loginRedirectRoute,
])

export const router = createRouter({
  routeTree,
  context: {
    queryClient,
  },
  defaultPreload: 'intent',
  defaultPreloadStaleTime: 0,
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
