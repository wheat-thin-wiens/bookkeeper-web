import * as pdfjsLib from 'pdfjs-dist'
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { useCallback, useEffect, useRef, useState } from 'react'
import { getApiErrorMessage, getBookFileUrl } from '../../api'
import { useSetBookCoverFromFileMutation } from './queries'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl

interface PickCoverPageModalProps {
  bookId: string
  fileId: string
  bookTitle: string
  onClose: () => void
}

const PREVIEW_MAX_WIDTH = 280
const COVER_EXPORT_WIDTH = 900

async function renderPageToJpegFile(
  doc: PDFDocumentProxy,
  pageNumber: number,
): Promise<File> {
  const page = await doc.getPage(pageNumber)
  const baseViewport = page.getViewport({ scale: 1 })
  const scale = COVER_EXPORT_WIDTH / Math.max(baseViewport.width, 1)
  const viewport = page.getViewport({ scale })

  const canvas = document.createElement('canvas')
  canvas.width = Math.floor(viewport.width)
  canvas.height = Math.floor(viewport.height)

  const context = canvas.getContext('2d')
  if (!context) {
    throw new Error('Unable to initialize canvas for cover export.')
  }

  await page.render({ canvas, canvasContext: context, viewport }).promise

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, 'image/jpeg', 0.92)
  })
  if (!blob) {
    throw new Error('Unable to encode cover image.')
  }

  return new File([blob], `cover-page-${pageNumber}.jpg`, {
    type: 'image/jpeg',
  })
}

export default function PickCoverPageModal({
  bookId,
  fileId,
  bookTitle,
  onClose,
}: PickCoverPageModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const renderTaskRef = useRef<RenderTask | null>(null)
  const setCoverMutation = useSetBookCoverFromFileMutation(bookId)

  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null)
  const [numPages, setNumPages] = useState(0)
  const [pageNumber, setPageNumber] = useState(1)
  const [isLoadingDoc, setIsLoadingDoc] = useState(true)
  const [isExporting, setIsExporting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const isSaving = isExporting || setCoverMutation.isPending
  const fileUrl = getBookFileUrl(bookId, fileId)

  useEffect(() => {
    let cancelled = false
    const controller = new AbortController()
    let loadingTask: ReturnType<typeof pdfjsLib.getDocument> | null = null

    async function loadPdf() {
      setIsLoadingDoc(true)
      setError(null)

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

        setPdfDoc(loadedDoc)
        setNumPages(loadedDoc.numPages)
        setPageNumber(1)
        setIsLoadingDoc(false)
      } catch (err) {
        if (cancelled || controller.signal.aborted) {
          return
        }
        setError(
          err instanceof Error ? err.message : 'Unable to load PDF preview.',
        )
        setIsLoadingDoc(false)
      }
    }

    void loadPdf()

    return () => {
      cancelled = true
      controller.abort()
      renderTaskRef.current?.cancel()
      if (loadingTask) {
        void loadingTask.destroy()
      }
    }
  }, [fileUrl])

  useEffect(() => {
    if (!pdfDoc || numPages === 0) {
      return
    }
    const canvas = canvasRef.current
    if (!canvas) {
      return
    }

    let cancelled = false

    async function renderPreview() {
      if (!pdfDoc || !canvas) {
        return
      }
      renderTaskRef.current?.cancel()

      try {
        const page = await pdfDoc.getPage(pageNumber)
        if (cancelled) {
          return
        }

        const baseViewport = page.getViewport({ scale: 1 })
        const scale = PREVIEW_MAX_WIDTH / Math.max(baseViewport.width, 1)
        const viewport = page.getViewport({ scale })
        const dpr = window.devicePixelRatio || 1

        canvas.width = Math.floor(viewport.width * dpr)
        canvas.height = Math.floor(viewport.height * dpr)
        canvas.style.width = `${Math.floor(viewport.width)}px`
        canvas.style.height = `${Math.floor(viewport.height)}px`

        const context = canvas.getContext('2d')
        if (!context) {
          return
        }
        context.setTransform(dpr, 0, 0, dpr, 0, 0)

        const task = page.render({ canvas, canvasContext: context, viewport })
        renderTaskRef.current = task
        await task.promise
      } catch (err) {
        if (
          cancelled ||
          (err instanceof Error && err.name === 'RenderingCancelledException')
        ) {
          return
        }
        setError(
          err instanceof Error ? err.message : 'Unable to render page preview.',
        )
      }
    }

    void renderPreview()

    return () => {
      cancelled = true
      renderTaskRef.current?.cancel()
    }
  }, [numPages, pageNumber, pdfDoc])

  const goPrev = useCallback(() => {
    setPageNumber((p) => Math.max(1, p - 1))
  }, [])

  const goNext = useCallback(() => {
    setPageNumber((p) => (numPages > 0 ? Math.min(numPages, p + 1) : p))
  }, [numPages])

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (isSaving) {
        return
      }
      if (event.key === 'Escape') {
        onClose()
      } else if (event.key === 'ArrowLeft') {
        goPrev()
      } else if (event.key === 'ArrowRight') {
        goNext()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [goNext, goPrev, isSaving, onClose])

  async function handleSelect() {
    if (!pdfDoc || isSaving) {
      return
    }
    setError(null)
    setIsExporting(true)

    try {
      const file = await renderPageToJpegFile(pdfDoc, pageNumber)
      await setCoverMutation.mutateAsync(file)
      onClose()
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update cover image.'))
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pick-cover-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/70 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-xl border border-stone-200 bg-white shadow-xl dark:border-stone-800 dark:bg-stone-900">
        <div className="flex items-center justify-between gap-3 border-b border-stone-200 px-5 py-3.5 dark:border-stone-800">
          <div className="min-w-0">
            <h2
              id="pick-cover-title"
              className="text-base font-semibold text-stone-900 dark:text-stone-100"
            >
              Choose cover page
            </h2>
            <p className="truncate text-xs text-stone-500 dark:text-stone-400">
              {bookTitle}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {numPages > 0 && (
              <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-medium tabular-nums text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                {pageNumber} / {numPages}
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              aria-label="Close modal"
              className="rounded-md p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-900 disabled:opacity-50 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="flex flex-col items-center p-5">
          <div className="flex min-h-[360px] w-full items-center justify-center rounded-lg border border-stone-200 bg-stone-100 p-4 dark:border-stone-800 dark:bg-stone-950">
            {isLoadingDoc ? (
              <span className="text-sm text-stone-500 dark:text-stone-400">
                Loading preview…
              </span>
            ) : (
              <canvas
                ref={canvasRef}
                className="rounded bg-white shadow-md dark:shadow-stone-950"
              />
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="mt-3 w-full rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
            >
              {error}
            </div>
          )}

          <div className="mt-4 grid w-full grid-cols-3 gap-2">
            <button
              type="button"
              onClick={goPrev}
              disabled={isLoadingDoc || isSaving || pageNumber <= 1}
              className="rounded-md border border-stone-300 bg-white px-3.5 py-1.5 text-sm font-medium text-stone-700 hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-45 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
            >
              Previous
            </button>

            <button
              type="button"
              onClick={() => void handleSelect()}
              disabled={isLoadingDoc || isSaving || !pdfDoc}
              className="rounded-md bg-stone-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-200"
            >
              {isSaving ? 'Saving…' : 'Select'}
            </button>

            <button
              type="button"
              onClick={goNext}
              disabled={
                isLoadingDoc || isSaving || numPages === 0 || pageNumber >= numPages
              }
              className="rounded-md border border-stone-300 bg-white px-3.5 py-1.5 text-sm font-medium text-stone-700 hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-45 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
