/**
 * useFormBuilderDnd  (v3 — performance fix)
 * -------------------------------------------------------------------
 * CRITICAL FIXES vs v2:
 *
 *  1. handleDragOver NO LONGER calls setSelectedFields on every pixel.
 *     v2's "live insertion while hovering" triggered a full React re-render
 *     on every mousemove event → caused the 3-second drag lag.
 *
 *     New strategy: preview only updates on DROP (handleDragEnd), which
 *     is the standard dnd-kit pattern. The DragOverlay ghost + the source
 *     card turning transparent already give clear visual feedback.
 *
 *  2. handleDragOver still handles WITHIN-PREVIEW reorder live (only
 *     fires when both source and target are inside the preview, which is
 *     a bounded operation and doesn't call setState on every movement).
 *
 *  3. All state setters use functional form to avoid stale closures
 *     without needing selectedFields in dependency arrays.
 */

import { useState, useCallback, useMemo, useRef } from 'react'
import {
  type DragStartEvent,
  type DragEndEvent,
  type DragOverEvent,
} from '@dnd-kit/core'
import { arrayMove } from '@dnd-kit/sortable'
import { toast } from 'sonner'
import type { fieldResponse } from '@/types/fieldTypes'

interface UseFormBuilderDndOptions {
  initialFields?: fieldResponse[]
}

export function useFormBuilderDnd(options: UseFormBuilderDndOptions = {}) {
  const [selectedFields, setSelectedFields] = useState<fieldResponse[]>(
    options.initialFields ?? [],
  )
  const [activeDragField, setActiveDragField] = useState<fieldResponse | null>(null)

  // Track last-seen over id to avoid redundant arrayMove calls
  const lastOverIdRef = useRef<string | null>(null)

  const selectedFieldIds = useMemo(
    () => selectedFields.map((f) => f._id),
    [selectedFields],
  )

  const selectedFieldIdSet = useMemo(
    () => new Set(selectedFields.map((f) => f._id)),
    [selectedFields],
  )
  // Ref so drag handlers can read current set without stale closures
  const selectedFieldIdSetRef = useRef(selectedFieldIdSet)
  selectedFieldIdSetRef.current = selectedFieldIdSet

  // ── public helpers ──────────────────────────────────────────────

  const resetFields = useCallback((fields: fieldResponse[]) => {
    setSelectedFields(fields)
  }, [])

  const addField = useCallback((field: fieldResponse) => {
    if (selectedFieldIdSetRef.current.has(field._id)) {
      toast.info('Field already in form.', {
        style: { backgroundColor: 'orange', color: 'white', fontSize: '16px' },
      })
      return
    }
    setSelectedFields((prev) => [...prev, field])
    toast.success('Field added to form!', {
      style: { backgroundColor: 'green', color: 'white', fontSize: '16px' },
    })
  }, [])

  const removeField = useCallback((fieldId: string) => {
    setSelectedFields((prev) => prev.filter((f) => f._id !== fieldId))
  }, [])

  const duplicateField = useCallback((field: fieldResponse) => {
    const duplicate: fieldResponse = {
      ...field,
      _id: `dup_${field._id}_${Date.now()}`,
      label: `${field.label} (copy)`,
      name: `${field.name}_copy`,
    }
    setSelectedFields((prev) => {
      const idx = prev.findIndex((f) => f._id === field._id)
      const next = [...prev]
      next.splice(idx + 1, 0, duplicate)
      return next
    })
    toast.success('Field duplicated!', {
      style: { backgroundColor: 'green', color: 'white', fontSize: '16px' },
    })
  }, [])

  // ── DnD event handlers ──────────────────────────────────────────

  const handleDragStart = useCallback((event: DragStartEvent) => {
    lastOverIdRef.current = null
    const field = event.active.data.current?.field as fieldResponse | undefined
    setActiveDragField(field ?? null)
  }, [])

  /**
   * handleDragOver — ONLY handles within-preview reordering.
   * Does NOT insert available fields on hover (that was the perf killer).
   * Deduplication via lastOverIdRef prevents redundant arrayMove calls.
   */
  const handleDragOver = useCallback((event: DragOverEvent) => {
    const { active, over } = event
    if (!over) return

    const activeSource: string = active.data.current?.source ?? ''
    const overSource: string = over.data.current?.source ?? ''

    // Only act on preview→preview reorder
    if (
      activeSource === 'preview' &&
      overSource === 'preview' &&
      active.id !== over.id
    ) {
      const overId = String(over.id)
      // Skip if we already processed this same over target
      if (lastOverIdRef.current === overId) return
      lastOverIdRef.current = overId

      setSelectedFields((prev) => {
        const oldIdx = prev.findIndex((f) => f._id === active.id)
        const newIdx = prev.findIndex((f) => f._id === over.id)
        if (oldIdx === -1 || newIdx === -1 || oldIdx === newIdx) return prev
        return arrayMove(prev, oldIdx, newIdx)
      })
    }
  }, [])

  /**
   * handleDragEnd — handles cross-container drop (available → preview)
   * and clears the active drag state.
   */
  const handleDragEnd = useCallback((event: DragEndEvent) => {
    setActiveDragField(null)
    lastOverIdRef.current = null

    const { active, over } = event
    const activeSource: string = active.data.current?.source ?? ''
    const activeField: fieldResponse | undefined = active.data.current?.field

    if (!activeField) return

    // Preview reorder was already handled live in handleDragOver
    if (activeSource === 'preview') return

    // Cross-container: available → preview
    if (activeSource === 'available') {
      if (!over) return

      const overId = String(over.id)
      const overSource: string = over.data.current?.source ?? ''
      const isValidTarget =
        overId === 'preview-dropzone' || overSource === 'preview'

      if (!isValidTarget) return

      if (selectedFieldIdSetRef.current.has(activeField._id)) {
        toast.info('Field already in form.', {
          style: { backgroundColor: 'orange', color: 'white', fontSize: '16px' },
        })
        return
      }

      setSelectedFields((prev) => {
        if (overSource === 'preview') {
          const overIdx = prev.findIndex((f) => f._id === over.id)
          if (overIdx !== -1) {
            const next = [...prev]
            next.splice(overIdx, 0, activeField)
            return next
          }
        }
        return [...prev, activeField]
      })

      toast.success('Field added to form!', {
        style: { backgroundColor: 'green', color: 'white', fontSize: '16px' },
      })
    }
  }, [])

  return {
    selectedFields,
    selectedFieldIds,
    selectedFieldIdSet,
    activeDragField,
    resetFields,
    addField,
    removeField,
    duplicateField,
    handleDragStart,
    handleDragOver,
    handleDragEnd,
  }
}
