---
name: bookkeeper-web
description: web interface for bookkeeper book server
---

## Stack
- Vite + React 19 + TypeScript (`strict: true`)
- Yarn (pinned via `packageManager` in `package.json`; `.yarnrc.yml` uses `nodeLinker: node-modules`)
- TanStack Router (routing) + TanStack Query (server state)
- Tailwind CSS
- Reader: `epub.js` (or Readium) for EPUB, `pdf.js` for PDF
- API client generated from `books-api`'s `openapi.yaml` (`openapi-typescript` / `openapi-fetch`)

## Layout
- `src/types/` — generated OpenAPI types (`src/types/api.d.ts`, do not hand-edit) and schema aliases (`src/types/index.ts`)
- `src/api/` — typed fetch client (`openapi-fetch`) and asset URL helpers
- `src/features/library/` — cover grid, filters, author/series/tag views, search
- `src/features/book/` — book detail, metadata editor, provider match picker, shelf assignment
- `src/features/reader/` — isolated, lazy-loaded EPUB/PDF reader route and progress sync
- `src/features/ingest/` — upload UI and ingest job status
- `src/features/auth/` — login, session handling, OPDS credential/token display
- `src/components/` — shared UI primitives (no API calls)

## Commands
- `yarn dev` — Vite dev server (proxies `/api` and `/files` to `VITE_API_URL`, default `http://localhost:8080`)
- `yarn build` — production bundle (`dist/`)
- `yarn typecheck` — `tsc --noEmit`
- `yarn lint` — ESLint
- `yarn test` — Vitest
- `yarn gen:api` — regenerate `src/types/api.d.ts` from `api/openapi.yaml`

## Hard Rules
- **Use Yarn only.** Never run `npm` or `pnpm` or commit `package-lock.json` / `pnpm-lock.yaml`. Keep `yarn.lock` in sync.
- **Keep `nodeLinker: node-modules`** in `.yarnrc.yml` (do not switch to PnP; `pdf.js` workers and Vite tooling rely on standard `node_modules` resolution).
- **Keep the reader bundle isolated.** `src/features/reader/` must be code-split (lazy route) so `epub.js`/`pdf.js` never bloat the library grid bundle.
- **Never duplicate backend types by hand.** All API DTOs come from `src/types/api.d.ts` (re-exported via `src/types/index.ts`). If a field is missing, update `api/openapi.yaml` first and re-run `yarn gen:api`.
- **Server state belongs in TanStack Query.** Don't mirror books, shelves, or progress in global React state/context.
- **No direct URL construction for book assets.** Use the URLs/helpers from `src/api/` so auth and base paths stay consistent.
- **Optimistic UI only where safe.** Reading progress debounces and syncs in the background; metadata edits wait for server confirmation.
- **Keep components small and feature-scoped.** Only promote to `src/components/` when reused across 2+ features.

## Verification
Before finishing a task: run `yarn typecheck`, `yarn lint`, `yarn test`, and `yarn build`.

## API Design and Documentation
The basic API structure for the `bookkeeper-server` package has been completed and can be found in the `api/` directory.

## Client Spec
The canonical platform-agnostic client feature specification lives in `spec/client-spec.yaml` (validated by `spec/client-spec.schema.json` and `spec/client-spec.test.ts`). Keep `spec/client-spec.yaml` updated whenever user-facing views, flows, or cross-client interoperability rules change in `bookkeeper-web`.

