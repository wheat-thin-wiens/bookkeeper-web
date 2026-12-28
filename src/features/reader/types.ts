import type { CreateAnnotationInput } from '../../types'

export interface ReaderSelection {
  input: Omit<CreateAnnotationInput, 'color'>
  clear: () => void
}

export const HIGHLIGHT_COLORS = [
  { name: 'yellow', label: 'Yellow', hex: '#eab308' },
  { name: 'green', label: 'Green', hex: '#22c55e' },
  { name: 'blue', label: 'Blue', hex: '#3b82f6' },
  { name: 'pink', label: 'Pink', hex: '#ec4899' },
  { name: 'orange', label: 'Orange', hex: '#f97316' },
] as const

export type HighlightColorName = (typeof HIGHLIGHT_COLORS)[number]['name']

export function resolveReaderHighlightColor(color: string): string {
  const normalized = color.trim().toLowerCase()
  const match = HIGHLIGHT_COLORS.find((c) => c.name === normalized)
  if (match) {
    return match.hex
  }
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(normalized)) {
    return normalized
  }
  return '#eab308'
}
