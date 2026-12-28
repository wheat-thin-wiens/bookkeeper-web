import * as pdfjsLib from 'pdfjs-dist'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import type { Annotation, Rect, UpsertReadingProgressInput } from '../../types'
import { PdfPageCanvas } from './PdfPageCanvas'
import './pdfTextLayer.css'
import type { ReaderSelection } from './types'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl

type PdfViewMode = 'single' | 'continuous'

const VIEW_MODE_STORAGE_KEY = 'bookkeeper-pdf-view-mode'

function getInitialViewMode(): PdfViewMode {
  try {
    const stored = localStorage.getItem(VIEW_MODE_STORAGE_KEY)
    if (stored === 'continuous' || stored === 'single') {
      return stored
    }
  } catch {
    // Ignore storage errors
  }
  return 'single'
}

interface PdfReaderProps {
  fileUrl: string
  initialPage?: number | null
  annotations: readonly Annotation[]
  onProgressChange: (payload: UpsertReadingProgressInput) => void
  onSelectionChange: (selection: ReaderSelection | null) => void
}

export function PdfReader({
  fileUrl,
  initialPage,
  annotations,
  onProgressChange,
  onSelectionChange,
}: PdfReaderProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const pageElementsRef = useRef<Map<number, HTMLDivElement>>(new Map())
  const onProgressRef = useRef(onProgressChange)
  const onSelectionRef = useRef(onSelectionChange)
  const initialPageRef = useRef(initialPage)
  const pendingScrollPageRef = useRef<number | null>(null)

  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null)
  const [scrollRoot, setScrollRoot] = useState<HTMLDivElement | null>(null)
  const [viewMode, setViewMode] = useState<PdfViewMode>(getInitialViewMode)
  const [numPages, setNumPages] = useState(0)
  const [pageNumber, setPageNumber] = useState(1)
  const [pageInput, setPageInput] = useState('1')
  const [scale, setScale] = useState(1.25)
  const [basePageSize, setBasePageSize] = useState({ width: 612, height: 792 })
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    onProgressRef.current = onProgressChange
  }, [onProgressChange])

  useEffect(() => {
    onSelectionRef.current = onSelectionChange
  }, [onSelectionChange])

  useEffect(() => {
    setScrollRoot(scrollContainerRef.current)
  }, [])

  const annotationsByPage = useMemo(() => {
    const map = new Map<number, Annotation[]>()
    for (const annotation of annotations) {
      if (annotation.page == null) {
        continue
      }
      const list = map.get(annotation.page)
      if (list) {
        list.push(annotation)
      } else {
        map.set(annotation.page, [annotation])
      }
    }
    return map
  }, [annotations])

  const reportProgress = useCallback((page: number, total: number) => {
    if (total <= 0) {
      return
    }
    const progress = Math.min(1, Math.max(0, page / total))
    onProgressRef.current({
      location: String(page),
      page,
      progress,
      status: page >= total ? 'finished' : 'reading',
    })
  }, [])

  const registerPageRef = useCallback(
    (page: number, el: HTMLDivElement | null) => {
      if (el) {
        pageElementsRef.current.set(page, el)
      } else {
        pageElementsRef.current.delete(page)
      }
    },
    [],
  )

  // Track text selections inside the PDF viewport
  useEffect(() => {
    function handleSelectionChange() {
      const container = scrollContainerRef.current
      const selection = window.getSelection()
      if (
        !container ||
        !selection ||
        selection.isCollapsed ||
        selection.rangeCount === 0
      ) {
        onSelectionRef.current(null)
        return
      }

      const range = selection.getRangeAt(0)
      if (!container.contains(range.commonAncestorContainer)) {
        onSelectionRef.current(null)
        return
      }

      const quote = selection.toString().replace(/\s+/g, ' ').trim()
      if (!quote) {
        onSelectionRef.current(null)
        return
      }

      const clientRects = Array.from(range.getClientRects()).filter(
        (r) => r.width >= 1 && r.height >= 1,
      )

      const rectsByPage = new Map<number, Rect[]>()
      for (const [page, el] of pageElementsRef.current.entries()) {
        const pageRect = el.getBoundingClientRect()
        if (pageRect.width <= 0 || pageRect.height <= 0) {
          continue
        }
        for (const r of clientRects) {
          const left = Math.max(pageRect.left, r.left)
          const right = Math.min(pageRect.right, r.right)
          const top = Math.max(pageRect.top, r.top)
          const bottom = Math.min(pageRect.bottom, r.bottom)
          if (right <= left || bottom <= top) {
            continue
          }
          const normalized: Rect = {
            x: Math.min(1, Math.max(0, (left - pageRect.left) / pageRect.width)),
            y: Math.min(1, Math.max(0, (top - pageRect.top) / pageRect.height)),
            width: Math.min(1, (right - left) / pageRect.width),
            height: Math.min(1, (bottom - top) / pageRect.height),
          }
          if (normalized.width > 0 && normalized.height > 0) {
            const list = rectsByPage.get(page)
            if (list) {
              list.push(normalized)
            } else {
              rectsByPage.set(page, [normalized])
            }
          }
        }
      }

      const matchedPages = Array.from(rectsByPage.keys()).sort((a, b) => a - b)
      const startPage = matchedPages[0] ?? pageNumber
      const endPage = matchedPages[matchedPages.length - 1] ?? startPage
      const location =
        startPage === endPage ? String(startPage) : `${startPage}-${endPage}`
      const primaryRects = rectsByPage.get(startPage) ?? []

      onSelectionRef.current({
        input: {
          location,
          page: startPage,
          quote,
          ...(primaryRects.length > 0
            ? { position: { rects: primaryRects } }
            : {}),
        },
        clear: () => {
          window.getSelection()?.removeAllRanges()
          onSelectionRef.current(null)
        },
      })
    }

    document.addEventListener('selectionchange', handleSelectionChange)
    return () => {
      document.removeEventListener('selectionchange', handleSelectionChange)
      onSelectionRef.current(null)
    }
  }, [pageNumber])

  // Load PDF document
  useEffect(() => {
    let cancelled = false
    const controller = new AbortController()
    let loadingTask: ReturnType<typeof pdfjsLib.getDocument> | null = null

    async function loadPdf() {
      setIsLoading(true)
      setLoadError(null)
      setPdfDoc(null)

      try {
        const response = await fetch(fileUrl, {
          credentials: 'include',
          signal: controller.signal,
        })
        if (!response.ok) {
          throw new Error(
            `Failed to load PDF (${response.status} ${response.statusText})`,
          )
        }
        const buffer = await response.arrayBuffer()
        if (cancelled) {
          return
        }

        loadingTask = pdfjsLib.getDocument({ data: buffer })
        const loadedDoc = await loadingTask.promise
        if (cancelled) {
          void loadingTask.destroy()
          return
        }

        const firstPage = await loadedDoc.getPage(1)
        const baseViewport = firstPage.getViewport({ scale: 1 })
        if (!cancelled) {
          setBasePageSize({
            width: baseViewport.width,
            height: baseViewport.height,
          })
        }

        setPdfDoc(loadedDoc)
        setNumPages(loadedDoc.numPages)

        const startPage = Math.min(
          loadedDoc.numPages,
          Math.max(1, initialPageRef.current ?? 1),
        )
        setPageNumber(startPage)
        setPageInput(String(startPage))
        if (startPage > 1) {
          pendingScrollPageRef.current = startPage
        }
        setIsLoading(false)
      } catch (err) {
        if (cancelled || controller.signal.aborted) {
          return
        }
        setLoadError(
          err instanceof Error ? err.message : 'Unable to open PDF file.',
        )
        setIsLoading(false)
      }
    }

    void loadPdf()

    return () => {
      cancelled = true
      controller.abort()
      if (loadingTask) {
        void loadingTask.destroy()
      }
    }
  }, [fileUrl])

  // Scroll to target page when entering continuous mode or loading with saved page
  useEffect(() => {
    if (viewMode !== 'continuous' || numPages === 0) {
      return
    }
    const targetPage = pendingScrollPageRef.current
    if (targetPage === null) {
      return
    }
    pendingScrollPageRef.current = null
    const el = pageElementsRef.current.get(targetPage)
    el?.scrollIntoView({ behavior: 'auto', block: 'start' })
  }, [numPages, viewMode])

  // Track active page while scrolling in continuous mode
  useEffect(() => {
    if (viewMode !== 'continuous' || numPages === 0) {
      return
    }
    const container = scrollContainerRef.current
    if (!container) {
      return
    }

    let rafId: number | null = null

    function updateVisiblePage() {
      rafId = null
      if (!container) {
        return
      }
      const containerTop = container.getBoundingClientRect().top
      const anchorY = containerTop + container.clientHeight * 0.25

      let closestPage = 1
      let closestDistance = Number.POSITIVE_INFINITY

      for (const [page, el] of pageElementsRef.current.entries()) {
        const rect = el.getBoundingClientRect()
        if (rect.top <= anchorY && rect.bottom >= anchorY) {
          closestPage = page
          break
        }
        const distance = Math.abs(rect.top - anchorY)
        if (distance < closestDistance) {
          closestDistance = distance
          closestPage = page
        }
      }

      setPageNumber((prev) => {
        if (prev !== closestPage) {
          setPageInput(String(closestPage))
          reportProgress(closestPage, numPages)
          return closestPage
        }
        return prev
      })
    }

    function handleScroll() {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(updateVisiblePage)
      }
    }

    container.addEventListener('scroll', handleScroll, { passive: true })
    return () => {
      container.removeEventListener('scroll', handleScroll)
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId)
      }
    }
  }, [numPages, reportProgress, viewMode])

  const goToPage = useCallback(
    (next: number) => {
      if (numPages === 0) {
        return
      }
      const clamped = Math.min(numPages, Math.max(1, next))
      setPageNumber(clamped)
      setPageInput(String(clamped))

      if (viewMode === 'continuous') {
        const el = pageElementsRef.current.get(clamped)
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        reportProgress(clamped, numPages)
      }
    },
    [numPages, reportProgress, viewMode],
  )

  function handleChangeViewMode(nextMode: PdfViewMode) {
    if (nextMode === viewMode) {
      return
    }
    if (nextMode === 'continuous') {
      pendingScrollPageRef.current = pageNumber
    }
    setViewMode(nextMode)
    try {
      localStorage.setItem(VIEW_MODE_STORAGE_KEY, nextMode)
    } catch {
      // Ignore storage errors
    }
  }

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement
      ) {
        return
      }
      if (event.key === 'ArrowRight') {
        goToPage(pageNumber + 1)
      } else if (event.key === 'ArrowLeft') {
        goToPage(pageNumber - 1)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [goToPage, pageNumber])

  function handlePageSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const parsed = Number.parseInt(pageInput, 10)
    if (!Number.isNaN(parsed)) {
      goToPage(parsed)
    } else {
      setPageInput(String(pageNumber))
    }
  }

  const fallbackWidth = Math.floor(basePageSize.width * scale)
  const fallbackHeight = Math.floor(basePageSize.height * scale)

  return (
    <div className="flex h-[calc(100vh-10.5rem)] min-h-[480px] flex-col overflow-hidden rounded-xl border border-stone-200 bg-stone-100 dark:border-stone-800 dark:bg-stone-950">
      {/* Controls bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-stone-50 px-3 py-2 text-xs dark:border-stone-800 dark:bg-stone-900">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setScale((s) => Math.max(0.6, Number((s - 0.15).toFixed(2))))
              }
              aria-label="Zoom out"
              className="rounded-md border border-stone-300 bg-white px-2 py-1 font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
            >
              −
            </button>
            <span className="w-12 text-center text-stone-500 dark:text-stone-400">
              {Math.round(scale * 100)}%
            </span>
            <button
              type="button"
              onClick={() =>
                setScale((s) => Math.min(2.5, Number((s + 0.15).toFixed(2))))
              }
              aria-label="Zoom in"
              className="rounded-md border border-stone-300 bg-white px-2 py-1 font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
            >
              +
            </button>
          </div>

          <div
            role="group"
            aria-label="PDF view mode"
            className="inline-flex overflow-hidden rounded-md border border-stone-300 dark:border-stone-700"
          >
            <button
              type="button"
              onClick={() => handleChangeViewMode('single')}
              aria-pressed={viewMode === 'single'}
              className={
                viewMode === 'single'
                  ? 'bg-stone-900 px-2.5 py-1 font-medium text-white dark:bg-stone-100 dark:text-stone-900'
                  : 'bg-white px-2.5 py-1 font-medium text-stone-700 hover:bg-stone-100 dark:bg-stone-800 dark:text-stone-300 dark:hover:bg-stone-700'
              }
            >
              Single
            </button>
            <button
              type="button"
              onClick={() => handleChangeViewMode('continuous')}
              aria-pressed={viewMode === 'continuous'}
              className={
                viewMode === 'continuous'
                  ? 'border-l border-stone-300 bg-stone-900 px-2.5 py-1 font-medium text-white dark:border-stone-700 dark:bg-stone-100 dark:text-stone-900'
                  : 'border-l border-stone-300 bg-white px-2.5 py-1 font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300 dark:hover:bg-stone-700'
              }
            >
              Continuous
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => goToPage(pageNumber - 1)}
            disabled={pageNumber <= 1}
            className="rounded-md border border-stone-300 bg-white px-2.5 py-1 font-medium text-stone-700 hover:bg-stone-100 disabled:opacity-40 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
          >
            ← Prev
          </button>

          <form onSubmit={handlePageSubmit} className="flex items-center gap-1">
            <input
              type="text"
              inputMode="numeric"
              aria-label="Page number"
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value)}
              className="w-12 rounded border border-stone-300 bg-white px-1.5 py-0.5 text-center text-xs text-stone-900 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
            />
            <span className="text-stone-500 dark:text-stone-400">
              / {numPages || '–'}
            </span>
          </form>

          <button
            type="button"
            onClick={() => goToPage(pageNumber + 1)}
            disabled={numPages === 0 || pageNumber >= numPages}
            className="rounded-md border border-stone-300 bg-white px-2.5 py-1 font-medium text-stone-700 hover:bg-stone-100 disabled:opacity-40 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
          >
            Next →
          </button>
        </div>
      </div>

      {/* Viewport */}
      <div
        ref={scrollContainerRef}
        className="relative flex flex-1 flex-col items-center overflow-auto p-4"
      >
        {isLoading && (
          <div className="my-auto text-sm text-stone-500 dark:text-stone-400">
            Loading PDF…
          </div>
        )}

        {loadError && (
          <div className="my-auto max-w-sm rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
            <p className="font-medium">Unable to open PDF</p>
            <p className="mt-1 text-red-600 dark:text-red-400">{loadError}</p>
          </div>
        )}

        {!isLoading && !loadError && viewMode === 'single' && pdfDoc && (
          <PdfPageCanvas
            key={`single-${pageNumber}`}
            doc={pdfDoc}
            pageNumber={pageNumber}
            scale={scale}
            fallbackWidth={fallbackWidth}
            fallbackHeight={fallbackHeight}
            scrollRoot={scrollRoot}
            eager
            annotations={annotationsByPage.get(pageNumber)}
            registerRef={registerPageRef}
            onRendered={(page) => reportProgress(page, numPages)}
          />
        )}

        {!isLoading && !loadError && viewMode === 'continuous' && pdfDoc && (
          <div className="flex flex-col items-center gap-4">
            {Array.from({ length: numPages }, (_, index) => {
              const page = index + 1
              return (
                <PdfPageCanvas
                  key={page}
                  doc={pdfDoc}
                  pageNumber={page}
                  scale={scale}
                  fallbackWidth={fallbackWidth}
                  fallbackHeight={fallbackHeight}
                  scrollRoot={scrollRoot}
                  annotations={annotationsByPage.get(page)}
                  registerRef={registerPageRef}
                />
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
