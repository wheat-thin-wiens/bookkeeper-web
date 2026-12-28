import ePub, {
  type Book as EpubBook,
  type Contents,
  type NavItem,
  type Rendition,
} from 'epubjs'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Annotation, UpsertReadingProgressInput } from '../../types'
import { resolveReaderHighlightColor, type ReaderSelection } from './types'

interface EpubReaderProps {
  fileUrl: string
  initialLocation?: string | null
  annotations: readonly Annotation[]
  onProgressChange: (payload: UpsertReadingProgressInput) => void
  onSelectionChange: (selection: ReaderSelection | null) => void
}

function getDocumentDark(): boolean {
  return document.documentElement.classList.contains('dark')
}

function applyRenditionTheme(
  rendition: Rendition,
  isDark: boolean,
  fontSizePercent: number,
) {
  rendition.themes.default({
    body: {
      color: isDark ? '#e7e5e4 !important' : '#1c1917 !important',
      background: isDark ? '#0c0a09 !important' : '#ffffff !important',
      'font-family': 'Georgia, "Times New Roman", serif',
      'line-height': '1.7',
      padding: '0 8px',
    },
    a: {
      color: isDark ? '#93c5fd !important' : '#1d4ed8 !important',
    },
    'p, li, div': {
      color: 'inherit',
    },
  })
  rendition.themes.fontSize(`${fontSizePercent}%`)
}

export function EpubReader({
  fileUrl,
  initialLocation,
  annotations,
  onProgressChange,
  onSelectionChange,
}: EpubReaderProps) {
  const viewerRef = useRef<HTMLDivElement>(null)
  const renditionRef = useRef<Rendition | null>(null)
  const appliedHighlightCfisRef = useRef<Set<string>>(new Set())
  const onProgressRef = useRef(onProgressChange)
  const onSelectionRef = useRef(onSelectionChange)
  const initialLocationRef = useRef(initialLocation)

  const [toc, setToc] = useState<NavItem[]>([])
  const [tocOpen, setTocOpen] = useState(false)
  const [fontSize, setFontSize] = useState(105)
  const [isDark, setIsDark] = useState<boolean>(getDocumentDark)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [percentage, setPercentage] = useState<number | null>(null)
  const [renditionReady, setRenditionReady] = useState(false)

  useEffect(() => {
    onProgressRef.current = onProgressChange
  }, [onProgressChange])

  useEffect(() => {
    onSelectionRef.current = onSelectionChange
  }, [onSelectionChange])

  // Watch html.dark class changes so the EPUB iframe theme stays in sync
  useEffect(() => {
    const observer = new MutationObserver(() => {
      setIsDark(getDocumentDark())
    })
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    })
    return () => observer.disconnect()
  }, [])

  // Re-apply theme or font size when changed
  useEffect(() => {
    if (renditionRef.current) {
      applyRenditionTheme(renditionRef.current, isDark, fontSize)
    }
  }, [isDark, fontSize])

  // Render saved EPUB highlights
  useEffect(() => {
    const rendition = renditionRef.current
    if (!rendition || !renditionReady) {
      return
    }

    for (const annotation of annotations) {
      if (!annotation.location.startsWith('epubcfi(')) {
        continue
      }
      if (appliedHighlightCfisRef.current.has(annotation.location)) {
        continue
      }
      const hex = resolveReaderHighlightColor(annotation.color)
      try {
        rendition.annotations.highlight(
          annotation.location,
          {},
          undefined,
          undefined,
          { fill: hex, 'fill-opacity': '0.35' },
        )
        appliedHighlightCfisRef.current.add(annotation.location)
      } catch {
        // Ignore invalid/unmatched CFIs
      }
    }
  }, [annotations, renditionReady])

  const goPrev = useCallback(() => {
    void renditionRef.current?.prev()
  }, [])

  const goNext = useCallback(() => {
    void renditionRef.current?.next()
  }, [])

  useEffect(() => {
    let cancelled = false
    let epubBook: EpubBook | null = null
    let rendition: Rendition | null = null
    const controller = new AbortController()
    const appliedCfis = appliedHighlightCfisRef.current

    async function loadEpub() {
      const container = viewerRef.current
      if (!container) {
        return
      }

      setIsLoading(true)
      setLoadError(null)
      setRenditionReady(false)
      appliedCfis.clear()
      container.innerHTML = ''

      try {
        const response = await fetch(fileUrl, {
          credentials: 'include',
          signal: controller.signal,
        })
        if (!response.ok) {
          throw new Error(
            `Failed to load EPUB (${response.status} ${response.statusText})`,
          )
        }
        const buffer = await response.arrayBuffer()
        if (cancelled) {
          return
        }

        epubBook = ePub(buffer)
        rendition = epubBook.renderTo(container, {
          width: '100%',
          height: '100%',
          spread: 'auto',
        })
        renditionRef.current = rendition

        applyRenditionTheme(rendition, getDocumentDark(), 105)

        rendition.hooks.content.register((contents: Contents) => {
          const doc = contents.document
          doc.addEventListener('selectionchange', () => {
            const sel = contents.window.getSelection()
            if (!sel || sel.isCollapsed || !sel.toString().trim()) {
              onSelectionRef.current(null)
            }
          })
        })

        rendition.on('selected', (cfiRange: string, contents: Contents) => {
          const text =
            contents.window.getSelection()?.toString().replace(/\s+/g, ' ').trim() ??
            ''
          if (!text) {
            onSelectionRef.current(null)
            return
          }
          onSelectionRef.current({
            input: {
              location: cfiRange,
              quote: text,
            },
            clear: () => {
              contents.window.getSelection()?.removeAllRanges()
              onSelectionRef.current(null)
            },
          })
        })

        rendition.on('keydown', (event: KeyboardEvent) => {
          if (event.key === 'ArrowRight') {
            void rendition?.next()
          } else if (event.key === 'ArrowLeft') {
            void rendition?.prev()
          }
        })

        rendition.on(
          'relocated',
          (location: { start?: { cfi?: string; percentage?: number } }) => {
            const cfi = location.start?.cfi
            if (!cfi || !epubBook) {
              return
            }

            let progress = location.start?.percentage ?? 0
            if (epubBook.locations.length() > 0) {
              const computed = epubBook.locations.percentageFromCfi(cfi)
              if (typeof computed === 'number' && !Number.isNaN(computed)) {
                progress = computed
              }
            }
            const clamped = Math.min(1, Math.max(0, progress))
            setPercentage(Math.round(clamped * 100))

            onProgressRef.current({
              location: cfi,
              progress: clamped,
              status: clamped >= 0.99 ? 'finished' : 'reading',
            })
          },
        )

        const startLoc = initialLocationRef.current
        if (startLoc) {
          try {
            await rendition.display(startLoc)
          } catch {
            await rendition.display()
          }
        } else {
          await rendition.display()
        }

        if (cancelled) {
          return
        }
        setIsLoading(false)
        setRenditionReady(true)

        const nav = await epubBook.loaded.navigation
        if (!cancelled) {
          setToc(nav.toc ?? [])
        }

        await epubBook.ready
        if (!cancelled) {
          await epubBook.locations.generate(1024)
        }
      } catch (err) {
        if (cancelled || controller.signal.aborted) {
          return
        }
        setLoadError(
          err instanceof Error ? err.message : 'Unable to open EPUB file.',
        )
        setIsLoading(false)
      }
    }

    void loadEpub()

    return () => {
      cancelled = true
      controller.abort()
      onSelectionRef.current(null)
      renditionRef.current = null
      appliedCfis.clear()
      rendition?.destroy()
      epubBook?.destroy()
    }
  }, [fileUrl])

  // Keyboard navigation when focus is outside the EPUB iframe
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement
      ) {
        return
      }
      if (event.key === 'ArrowRight') {
        goNext()
      } else if (event.key === 'ArrowLeft') {
        goPrev()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [goNext, goPrev])

  function handleSelectToc(href: string) {
    setTocOpen(false)
    void renditionRef.current?.display(href)
  }

  return (
    <div className="flex h-[calc(100vh-10.5rem)] min-h-[480px] flex-col overflow-hidden rounded-xl border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-950">
      {/* Controls bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-stone-50 px-3 py-2 text-xs dark:border-stone-800 dark:bg-stone-900">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTocOpen((prev) => !prev)}
            disabled={toc.length === 0}
            className="rounded-md border border-stone-300 bg-white px-2.5 py-1 font-medium text-stone-700 hover:bg-stone-100 disabled:opacity-40 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
          >
            Contents
          </button>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setFontSize((size) => Math.max(75, size - 10))}
              aria-label="Decrease font size"
              className="rounded-md border border-stone-300 bg-white px-2 py-1 font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
            >
              A-
            </button>
            <span className="w-10 text-center text-stone-500 dark:text-stone-400">
              {fontSize}%
            </span>
            <button
              type="button"
              onClick={() => setFontSize((size) => Math.min(180, size + 10))}
              aria-label="Increase font size"
              className="rounded-md border border-stone-300 bg-white px-2 py-1 font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
            >
              A+
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {percentage !== null && (
            <span className="text-stone-500 dark:text-stone-400">
              {percentage}%
            </span>
          )}
          <button
            type="button"
            onClick={goPrev}
            className="rounded-md border border-stone-300 bg-white px-2.5 py-1 font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
          >
            ← Prev
          </button>
          <button
            type="button"
            onClick={goNext}
            className="rounded-md border border-stone-300 bg-white px-2.5 py-1 font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
          >
            Next →
          </button>
        </div>
      </div>

      {/* Main reader surface */}
      <div className="relative flex flex-1 overflow-hidden">
        {tocOpen && (
          <aside className="z-10 w-64 shrink-0 overflow-y-auto border-r border-stone-200 bg-stone-50 p-3 dark:border-stone-800 dark:bg-stone-900">
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Table of Contents
            </h2>
            <ul className="space-y-1">
              {toc.map((item) => (
                <li key={item.id || item.href}>
                  <button
                    type="button"
                    onClick={() => handleSelectToc(item.href)}
                    className="w-full rounded px-2 py-1.5 text-left text-xs text-stone-700 hover:bg-stone-200 dark:text-stone-300 dark:hover:bg-stone-800"
                  >
                    {item.label.trim()}
                  </button>
                </li>
              ))}
            </ul>
          </aside>
        )}

        <div className="relative flex-1 overflow-hidden">
          {isLoading && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/80 text-sm text-stone-500 dark:bg-stone-950/80 dark:text-stone-400">
              Loading EPUB…
            </div>
          )}

          {loadError && (
            <div className="absolute inset-0 z-10 flex items-center justify-center p-6">
              <div className="max-w-sm rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
                <p className="font-medium">Unable to open EPUB</p>
                <p className="mt-1 text-red-600 dark:text-red-400">
                  {loadError}
                </p>
              </div>
            </div>
          )}

          <div ref={viewerRef} className="h-full w-full" />
        </div>
      </div>
    </div>
  )
}
