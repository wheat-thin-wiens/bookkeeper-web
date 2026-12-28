import type { Annotation, ImportPDFResult } from '../../types'

export function formatAnnotationPages(annotation: Annotation): string | null {
  const rangeMatch = annotation.location
    .trim()
    .match(/^(?:pages?:?)?\s*(\d+)\s*[-–]\s*(\d+)$/i)
  if (rangeMatch) {
    const start = Number.parseInt(rangeMatch[1], 10)
    const end = Number.parseInt(rangeMatch[2], 10)
    if (!Number.isNaN(start) && !Number.isNaN(end)) {
      return start === end ? `Page ${start}` : `Pages ${start}–${end}`
    }
  }

  if (annotation.page != null) {
    return `Page ${annotation.page}`
  }

  const singleMatch = annotation.location.trim().match(/^page:?\s*(\d+)$/i)
  if (singleMatch) {
    return `Page ${Number.parseInt(singleMatch[1], 10)}`
  }

  return null
}

export function sortAnnotationsByPage(
  annotations: readonly Annotation[],
): Annotation[] {
  return [...annotations].sort((a, b) => {
    const aPage = a.page ?? Number.POSITIVE_INFINITY
    const bPage = b.page ?? Number.POSITIVE_INFINITY
    if (aPage !== bPage) {
      return aPage - bPage
    }
    return Date.parse(a.created_at) - Date.parse(b.created_at)
  })
}

export interface PdfImportSummary {
  newIds: Set<string>
  addedCount: number
  alreadyRegisteredCount: number
  message: string
}

function annotationContentKey(annotation: Annotation): string {
  return `${annotation.page ?? ''}:${(annotation.quote ?? '').trim().toLowerCase()}`
}

export function summarizePdfImport(
  previous: readonly Annotation[],
  result: ImportPDFResult,
): PdfImportSummary {
  const previousIds = new Set(previous.map((a) => a.id))
  const previousContentKeys = new Set(
    previous
      .filter((a) => a.quote && a.quote.trim().length > 0)
      .map(annotationContentKey),
  )

  const pdfItems = result.items.filter((a) => a.source === 'pdf_import')
  const newIds = new Set<string>()
  let alreadyRegisteredCount = 0

  for (const item of result.items) {
    const isNewById = !previousIds.has(item.id)
    const hasQuote = Boolean(item.quote && item.quote.trim().length > 0)
    const isDuplicateContent =
      hasQuote && previousContentKeys.has(annotationContentKey(item))

    if (isNewById && !isDuplicateContent) {
      newIds.add(item.id)
    } else if (item.source === 'pdf_import') {
      alreadyRegisteredCount += 1
    }
  }

  const addedCount = newIds.size
  let message: string

  if (addedCount > 0 && alreadyRegisteredCount > 0) {
    message = `Imported ${addedCount} new ${addedCount === 1 ? 'highlight' : 'highlights'} (${alreadyRegisteredCount} already registered).`
  } else if (addedCount > 0) {
    message = `Imported ${addedCount} new ${addedCount === 1 ? 'highlight' : 'highlights'} from PDF.`
  } else if (alreadyRegisteredCount > 0) {
    message =
      alreadyRegisteredCount === 1
        ? '1 PDF highlight is already registered; no new highlights found.'
        : `All ${alreadyRegisteredCount} PDF highlights are already registered; no new highlights found.`
  } else if (pdfItems.length === 0) {
    message = 'No embedded highlights found in this PDF.'
  } else {
    message = 'No new PDF highlights found.'
  }

  return {
    newIds,
    addedCount,
    alreadyRegisteredCount,
    message,
  }
}
