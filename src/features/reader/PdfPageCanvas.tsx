import * as pdfjsLib from 'pdfjs-dist'
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { Annotation } from '../../types'
import { resolveReaderHighlightColor } from './types'

interface PdfPageCanvasProps {
  doc: PDFDocumentProxy
  pageNumber: number
  scale: number
  fallbackWidth: number
  fallbackHeight: number
  scrollRoot: HTMLDivElement | null
  eager?: boolean
  annotations?: readonly Annotation[]
  registerRef?: (pageNumber: number, el: HTMLDivElement | null) => void
  onRendered?: (pageNumber: number) => void
}

export function PdfPageCanvas({
  doc,
  pageNumber,
  scale,
  fallbackWidth,
  fallbackHeight,
  scrollRoot,
  eager = false,
  annotations = [],
  registerRef,
  onRendered,
}: PdfPageCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const textLayerRef = useRef<HTMLDivElement>(null)
  const renderTaskRef = useRef<RenderTask | null>(null)
  const textLayerTaskRef = useRef<pdfjsLib.TextLayer | null>(null)
  const onRenderedRef = useRef(onRendered)

  const [isNearViewport, setIsNearViewport] = useState(false)
  const shouldRender = eager || isNearViewport
  const [dimensions, setDimensions] = useState<{
    width: number
    height: number
  } | null>(null)

  useEffect(() => {
    onRenderedRef.current = onRendered
  }, [onRendered])

  useEffect(() => {
    const el = containerRef.current
    registerRef?.(pageNumber, el)
    return () => registerRef?.(pageNumber, null)
  }, [pageNumber, registerRef])

  useEffect(() => {
    if (eager) {
      return
    }
    const el = containerRef.current
    if (!el) {
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (entry?.isIntersecting) {
          setIsNearViewport(true)
        }
      },
      {
        root: scrollRoot,
        rootMargin: '600px 0px',
      },
    )

    observer.observe(el)
    return () => observer.disconnect()
  }, [eager, scrollRoot])

  useEffect(() => {
    if (!shouldRender) {
      return
    }

    let cancelled = false

    async function renderPage() {
      const canvas = canvasRef.current
      const textLayerEl = textLayerRef.current
      if (!canvas || !textLayerEl) {
        return
      }
      renderTaskRef.current?.cancel()
      textLayerTaskRef.current?.cancel()
      textLayerEl.innerHTML = ''

      try {
        const page = await doc.getPage(pageNumber)
        if (cancelled) {
          return
        }

        const viewport = page.getViewport({ scale })
        const width = Math.floor(viewport.width)
        const height = Math.floor(viewport.height)
        setDimensions({ width, height })

        const dpr = window.devicePixelRatio || 1
        canvas.width = Math.floor(viewport.width * dpr)
        canvas.height = Math.floor(viewport.height * dpr)
        canvas.style.width = `${width}px`
        canvas.style.height = `${height}px`

        const context = canvas.getContext('2d')
        if (!context) {
          return
        }
        context.setTransform(dpr, 0, 0, dpr, 0, 0)

        const task = page.render({
          canvas,
          canvasContext: context,
          viewport,
        })
        renderTaskRef.current = task
        await task.promise
        if (cancelled) {
          return
        }

        const textContent = await page.getTextContent()
        if (cancelled) {
          return
        }

        const textLayer = new pdfjsLib.TextLayer({
          textContentSource: textContent,
          container: textLayerEl,
          viewport,
        })
        textLayerTaskRef.current = textLayer
        await textLayer.render()

        if (!cancelled) {
          onRenderedRef.current?.(pageNumber)
        }
      } catch (err) {
        if (
          cancelled ||
          (err instanceof Error &&
            (err.name === 'RenderingCancelledException' ||
              err.name === 'AbortException'))
        ) {
          return
        }
      }
    }

    void renderPage()

    return () => {
      cancelled = true
      renderTaskRef.current?.cancel()
      textLayerTaskRef.current?.cancel()
    }
  }, [doc, pageNumber, scale, shouldRender])

  const width = dimensions?.width ?? fallbackWidth
  const height = dimensions?.height ?? fallbackHeight

  return (
    <div
      ref={containerRef}
      data-page-number={pageNumber}
      style={{ width, minHeight: height }}
      className="relative flex items-center justify-center overflow-hidden rounded bg-white shadow-md dark:shadow-stone-950"
    >
      <canvas ref={canvasRef} className="block rounded" />

      {/* Saved highlight overlays */}
      {annotations.length > 0 && (
        <div className="pointer-events-none absolute inset-0 z-10">
          {annotations.map((annotation) => {
            const rects = annotation.position?.rects
            if (!rects || rects.length === 0) {
              return null
            }
            const color = resolveReaderHighlightColor(annotation.color)
            return rects.map((rect, index) => (
              <div
                key={`${annotation.id}-${index}`}
                style={{
                  left: `${rect.x * 100}%`,
                  top: `${rect.y * 100}%`,
                  width: `${rect.width * 100}%`,
                  height: `${rect.height * 100}%`,
                  backgroundColor: color,
                }}
                className="absolute rounded-[2px] opacity-35 mix-blend-multiply"
              />
            ))
          })}
        </div>
      )}

      {/* Selectable text layer */}
      <div
        ref={textLayerRef}
        className="textLayer"
        style={{ '--total-scale-factor': scale } as CSSProperties}
      />

      {!dimensions && (
        <span className="pointer-events-none absolute text-xs text-stone-400">
          Page {pageNumber}
        </span>
      )}
    </div>
  )
}
