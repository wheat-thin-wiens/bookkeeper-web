import { useSyncExternalStore } from 'react'
import { getApiErrorMessage } from '../../api'
import { queryClient } from '../../queryClient'
import type { IngestResult, PotentialDuplicateConflict } from '../../types'
import {
  applyIngestResultToCache,
  uploadBook,
  type UploadBookOutcome,
  type UploadBookVariables,
  type UploadHighlightsChoice,
} from './queries'
import { createUploadItemId } from './uploadUtils'

export type UploadStatus =
  | 'queued'
  | 'uploading'
  | 'conflict'
  | 'skipped'
  | 'done'
  | 'error'

export interface UploadQueueItem {
  id: string
  file: File
  status: UploadStatus
  force?: boolean
  result?: IngestResult
  conflict?: PotentialDuplicateConflict
  highlightsChoice?: UploadHighlightsChoice
  error?: string
}

export interface PendingHighlightPrompt {
  itemId: string
  file: File
  result: IngestResult
  force?: boolean
}

export interface UploadQueueState {
  items: UploadQueueItem[]
  highlightPrompts: PendingHighlightPrompt[]
  isApplyingHighlightChoice: boolean
  highlightChoiceError: string | null
}

const SUPPORTED_EXTENSIONS = new Set(['.epub', '.pdf'])

function isSupportedBookFile(file: File): boolean {
  const lower = file.name.toLowerCase()
  for (const ext of SUPPORTED_EXTENSIONS) {
    if (lower.endsWith(ext)) {
      return true
    }
  }
  return (
    file.type === 'application/epub+zip' || file.type === 'application/pdf'
  )
}

interface UploadQueueStoreDeps {
  upload: (variables: UploadBookVariables) => Promise<UploadBookOutcome>
  onIngested?: (result: IngestResult) => void
  createId?: (file: Pick<File, 'name' | 'size'>) => string
}

function createInitialState(): UploadQueueState {
  return {
    items: [],
    highlightPrompts: [],
    isApplyingHighlightChoice: false,
    highlightChoiceError: null,
  }
}

export function createUploadQueueStore({
  upload,
  onIngested,
  createId = createUploadItemId,
}: UploadQueueStoreDeps) {
  let state: UploadQueueState = createInitialState()
  const listeners = new Set<() => void>()
  const pendingQueue: UploadQueueItem[] = []
  let isProcessing = false
  let generation = 0

  function emit() {
    for (const listener of listeners) {
      listener()
    }
  }

  function setState(updater: (prev: UploadQueueState) => UploadQueueState) {
    state = updater(state)
    emit()
  }

  function updateItem(
    itemId: string,
    updater: (entry: UploadQueueItem) => UploadQueueItem,
  ) {
    setState((prev) => ({
      ...prev,
      items: prev.items.map((entry) =>
        entry.id === itemId ? updater(entry) : entry,
      ),
    }))
  }

  async function drainQueue() {
    if (isProcessing) {
      return
    }
    isProcessing = true
    const runGeneration = generation

    try {
      while (pendingQueue.length > 0) {
        if (generation !== runGeneration) {
          return
        }

        const item = pendingQueue.shift()
        if (!item) {
          continue
        }

        if (!isSupportedBookFile(item.file)) {
          updateItem(item.id, (entry) => ({
            ...entry,
            status: 'error',
            error: 'Unsupported file type. Please upload EPUB or PDF.',
          }))
          continue
        }

        updateItem(item.id, (entry) => ({
          ...entry,
          status: 'uploading',
          conflict: undefined,
          error: undefined,
        }))

        try {
          const outcome = await upload({
            file: item.file,
            force: item.force,
          })

          if (generation !== runGeneration) {
            return
          }

          if (outcome.status === 'potential_duplicate') {
            updateItem(item.id, (entry) => ({
              ...entry,
              status: 'conflict',
              conflict: outcome.conflict,
              error: undefined,
            }))
            continue
          }

          const { result } = outcome
          onIngested?.(result)

          setState((prev) => ({
            ...prev,
            items: prev.items.map((entry) =>
              entry.id === item.id
                ? {
                    ...entry,
                    status: 'done',
                    result,
                    conflict: undefined,
                    error: undefined,
                  }
                : entry,
            ),
            highlightPrompts:
              result.embedded_highlight_count > 0
                ? [
                    ...prev.highlightPrompts,
                    {
                      itemId: item.id,
                      file: item.file,
                      result,
                      force: item.force,
                    },
                  ]
                : prev.highlightPrompts,
          }))
        } catch (err) {
          if (generation !== runGeneration) {
            return
          }

          updateItem(item.id, (entry) => ({
            ...entry,
            status: 'error',
            error: getApiErrorMessage(err, 'Upload failed'),
          }))
        }
      }
    } finally {
      if (generation === runGeneration) {
        isProcessing = false
        if (pendingQueue.length > 0) {
          void drainQueue()
        }
      }
    }
  }

  function subscribe(listener: () => void): () => void {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }

  function getSnapshot(): UploadQueueState {
    return state
  }

  function enqueueFiles(fileList: FileList | File[]) {
    const files = Array.from(fileList)
    if (files.length === 0) {
      return
    }

    const newItems: UploadQueueItem[] = files.map((file) => ({
      id: createId(file),
      file,
      status: 'queued',
    }))

    setState((prev) => ({
      ...prev,
      items: [...newItems, ...prev.items],
    }))
    pendingQueue.push(...newItems)
    void drainQueue()
  }

  function retryItem(itemId: string) {
    const existing = state.items.find((entry) => entry.id === itemId)
    if (!existing || existing.status !== 'error') {
      return
    }

    const nextItem: UploadQueueItem = {
      ...existing,
      status: 'queued',
      conflict: undefined,
      error: undefined,
    }

    updateItem(itemId, () => nextItem)
    pendingQueue.push(nextItem)
    void drainQueue()
  }

  function forceUploadItem(itemId: string) {
    const existing = state.items.find((entry) => entry.id === itemId)
    if (!existing || existing.status !== 'conflict') {
      return
    }

    const forcedItem: UploadQueueItem = {
      ...existing,
      status: 'queued',
      force: true,
      conflict: undefined,
      error: undefined,
    }

    updateItem(itemId, () => forcedItem)
    pendingQueue.push(forcedItem)
    void drainQueue()
  }

  function skipConflict(itemId: string) {
    const existing = state.items.find((entry) => entry.id === itemId)
    if (!existing || existing.status !== 'conflict') {
      return
    }

    updateItem(itemId, (entry) => ({
      ...entry,
      status: 'skipped',
      conflict: undefined,
      error: undefined,
    }))
  }

  function skipAllConflicts() {
    if (!state.items.some((entry) => entry.status === 'conflict')) {
      return
    }

    setState((prev) => ({
      ...prev,
      items: prev.items.map((entry) =>
        entry.status === 'conflict'
          ? {
              ...entry,
              status: 'skipped',
              conflict: undefined,
              error: undefined,
            }
          : entry,
      ),
    }))
  }

  function forceUploadAllConflicts() {
    const forcedItems = state.items
      .filter((entry) => entry.status === 'conflict')
      .map(
        (entry): UploadQueueItem => ({
          ...entry,
          status: 'queued',
          force: true,
          conflict: undefined,
          error: undefined,
        }),
      )

    if (forcedItems.length === 0) {
      return
    }

    const forcedById = new Map(forcedItems.map((entry) => [entry.id, entry]))
    setState((prev) => ({
      ...prev,
      items: prev.items.map((entry) =>
        entry.status === 'conflict'
          ? (forcedById.get(entry.id) ?? entry)
          : entry,
      ),
    }))
    pendingQueue.push(...forcedItems)
    void drainQueue()
  }

  function clearFinished() {
    setState((prev) => ({
      ...prev,
      items: prev.items.filter(
        (item) =>
          item.status === 'queued' ||
          item.status === 'uploading' ||
          item.status === 'conflict',
      ),
    }))
  }

  async function resolveHighlightPrompt(choice: UploadHighlightsChoice) {
    const activePrompt = state.highlightPrompts[0]
    if (!activePrompt || state.isApplyingHighlightChoice) {
      return
    }

    const runGeneration = generation
    setState((prev) => ({
      ...prev,
      isApplyingHighlightChoice: true,
      highlightChoiceError: null,
    }))

    try {
      const outcome = await upload({
        file: activePrompt.file,
        highlights: choice,
        force: activePrompt.force,
      })

      if (generation !== runGeneration) {
        return
      }

      if (outcome.status === 'potential_duplicate') {
        setState((prev) => ({
          ...prev,
          isApplyingHighlightChoice: false,
          highlightChoiceError: outcome.conflict.error,
        }))
        return
      }

      onIngested?.(outcome.result)
      setState((prev) => ({
        ...prev,
        isApplyingHighlightChoice: false,
        highlightChoiceError: null,
        items: prev.items.map((entry) =>
          entry.id === activePrompt.itemId
            ? { ...entry, result: outcome.result, highlightsChoice: choice }
            : entry,
        ),
        highlightPrompts: prev.highlightPrompts.slice(1),
      }))
    } catch (err) {
      if (generation !== runGeneration) {
        return
      }

      setState((prev) => ({
        ...prev,
        isApplyingHighlightChoice: false,
        highlightChoiceError: getApiErrorMessage(
          err,
          'Failed to apply highlight choice',
        ),
      }))
    }
  }

  function reset() {
    generation += 1
    pendingQueue.length = 0
    isProcessing = false
    state = createInitialState()
    emit()
  }

  return {
    subscribe,
    getSnapshot,
    enqueueFiles,
    retryItem,
    forceUploadItem,
    skipConflict,
    skipAllConflicts,
    forceUploadAllConflicts,
    clearFinished,
    resolveHighlightPrompt,
    reset,
  }
}

export const uploadQueueStore = createUploadQueueStore({
  upload: uploadBook,
  onIngested: (result) => applyIngestResultToCache(queryClient, result),
})

export function useUploadQueue(): UploadQueueState {
  return useSyncExternalStore(
    uploadQueueStore.subscribe,
    uploadQueueStore.getSnapshot,
  )
}
