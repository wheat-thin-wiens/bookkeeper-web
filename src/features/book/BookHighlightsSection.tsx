import { useState } from 'react'
import { getApiErrorMessage } from '../../api'
import type { Annotation } from '../../types'
import {
  formatAnnotationPages,
  sortAnnotationsByPage,
  summarizePdfImport,
} from './highlights'
import { useBookAnnotations, useImportPdfHighlightsMutation } from './queries'

interface BookHighlightsSectionProps {
  bookId: string
  hasPdfFile: boolean
}

const NAMED_COLORS: Record<string, string> = {
  yellow: '#eab308',
  amber: '#f59e0b',
  orange: '#f97316',
  green: '#22c55e',
  blue: '#3b82f6',
  purple: '#a855f7',
  pink: '#ec4899',
  red: '#ef4444',
}

function resolveHighlightColor(color: string): string {
  const normalized = color.trim().toLowerCase()
  if (normalized in NAMED_COLORS) {
    return NAMED_COLORS[normalized]
  }
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(normalized)) {
    return normalized
  }
  return '#eab308'
}

export function BookHighlightsSection({
  bookId,
  hasPdfFile,
}: BookHighlightsSectionProps) {
  const annotationsQuery = useBookAnnotations(bookId)
  const importPdfMutation = useImportPdfHighlightsMutation(bookId)
  const [importNotice, setImportNotice] = useState<string | null>(null)
  const [newlyImportedIds, setNewlyImportedIds] = useState<Set<string>>(
    () => new Set(),
  )

  const highlightedQuotes = sortAnnotationsByPage(
    (annotationsQuery.data ?? []).filter(
      (annotation): annotation is Annotation =>
        Boolean(annotation.quote && annotation.quote.trim().length > 0),
    ),
  )

  function handleImportPdf() {
    const previousAnnotations = annotationsQuery.data ?? []
    setImportNotice(null)
    setNewlyImportedIds(new Set())

    importPdfMutation.mutate(undefined, {
      onSuccess: (result) => {
        const summary = summarizePdfImport(previousAnnotations, result)
        setImportNotice(summary.message)
        setNewlyImportedIds(summary.newIds)
      },
    })
  }

  return (
    <section className="space-y-4 border-t border-stone-200 pt-6 dark:border-stone-800">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <h2 className="text-lg font-semibold tracking-tight text-stone-900 dark:text-stone-100">
            Highlighted Quotes
          </h2>
          {!annotationsQuery.isPending && !annotationsQuery.isError && (
            <span className="rounded-full bg-stone-200 px-2 py-0.5 text-xs font-medium text-stone-700 dark:bg-stone-800 dark:text-stone-300">
              {highlightedQuotes.length}
            </span>
          )}
        </div>

        {hasPdfFile && (
          <button
            type="button"
            onClick={handleImportPdf}
            disabled={importPdfMutation.isPending}
            className="rounded-md border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
          >
            {importPdfMutation.isPending
              ? 'Scanning PDF…'
              : 'Import PDF highlights'}
          </button>
        )}
      </div>

      {importNotice && (
        <p className="text-xs text-stone-600 dark:text-stone-400">
          {importNotice}
        </p>
      )}

      {importPdfMutation.isError && (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
        >
          {getApiErrorMessage(importPdfMutation.error)}
        </div>
      )}

      {annotationsQuery.isPending ? (
        <div className="space-y-3">
          {Array.from({ length: 2 }).map((_, index) => (
            <div
              key={index}
              className="h-24 animate-pulse rounded-xl bg-stone-200 dark:bg-stone-800"
            />
          ))}
        </div>
      ) : annotationsQuery.isError ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
          <p className="font-medium">Unable to load highlighted quotes</p>
          <p className="mt-1 text-red-600 dark:text-red-400">
            {getApiErrorMessage(annotationsQuery.error)}
          </p>
          <button
            type="button"
            onClick={() => void annotationsQuery.refetch()}
            className="mt-3 rounded-md bg-red-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-800 dark:bg-red-800 dark:hover:bg-red-700"
          >
            Retry
          </button>
        </div>
      ) : highlightedQuotes.length === 0 ? (
        <div className="rounded-xl border border-dashed border-stone-300 bg-white/60 p-6 text-center text-sm text-stone-500 dark:border-stone-800 dark:bg-stone-900/40 dark:text-stone-400">
          No highlighted quotes for this book yet.
        </div>
      ) : (
        <ul className="space-y-3">
          {highlightedQuotes.map((annotation) => {
            const pageLabel = formatAnnotationPages(annotation)
            const accentColor = resolveHighlightColor(annotation.color)
            const isNewlyImported = newlyImportedIds.has(annotation.id)

            return (
              <li
                key={annotation.id}
                className="overflow-hidden rounded-xl border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900/70"
              >
                <div
                  className="border-l-4 px-5 py-4"
                  style={{ borderLeftColor: accentColor }}
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {pageLabel && (
                        <span className="rounded-md bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-700 dark:bg-stone-800 dark:text-stone-300">
                          {pageLabel}
                        </span>
                      )}
                      {annotation.source === 'pdf_import' && (
                        <span className="rounded-md border border-stone-200 px-1.5 py-0.5 text-[11px] font-medium text-stone-500 dark:border-stone-700 dark:text-stone-400">
                          PDF highlight
                        </span>
                      )}
                      {isNewlyImported && (
                        <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 text-[11px] font-medium text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                          New
                        </span>
                      )}
                    </div>
                  </div>

                  <blockquote className="text-sm leading-relaxed text-stone-800 dark:text-stone-200">
                    “{annotation.quote?.trim()}”
                  </blockquote>

                  {annotation.note && annotation.note.trim().length > 0 && (
                    <p className="mt-2.5 border-t border-stone-100 pt-2.5 text-xs leading-relaxed text-stone-600 dark:border-stone-800 dark:text-stone-400">
                      {annotation.note.trim()}
                    </p>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
