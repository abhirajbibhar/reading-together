/** Keeps the open PDF's annotations and the database in step */
import { useEffect, useState } from 'react'
import { usePageList } from '@embedpdf/react/runtime'
import { useInteraction } from '@embedpdf/react/interaction'
import {
  AnnotationTransfer,
  annotationKey,
  useAnnotation,
  useAnnotationEvent,
  useAnnotationState
} from '@embedpdf/react/annotation'
import { api } from '../../lib/api'
import { useReaderStore } from '../../stores/readerStore'
import type { Annotation } from '../../types'

export interface SyncState {
  /** database row id → the annotation it became in this document */
  loaded: Map<string, { ref: any; bundle: string; owner: string; at: number }>
  rowOf: Map<string, string>
  queue: Promise<unknown>
  /** text under the latest markup, shown in its discussion */
  quote: { text: string; at: number } | null
}

export const newSyncState = (): SyncState => ({
  loaded: new Map(),
  rowOf: new Map(),
  queue: Promise.resolve(),
  quote: null
})

const MARKUP = ['highlight', 'underline', 'strikeout', 'squiggly']

export default function AnnotationSync({
  bookId,
  userId,
  sync
}: {
  bookId: string
  userId?: string
  sync: SyncState
}) {
  const annotation = useAnnotation()
  const interaction = useInteraction()
  const pages = usePageList()
  const ready = useAnnotationState((s: any) => s.status === 'ready')
  const rows = useReaderStore((s) => s.annotations)
  const [error, setError] = useState('')

  // One change at a time, so an import has finished before its events are read
  const run = (task: () => Promise<unknown>) => {
    sync.queue = sync.queue.then(task).catch((e) => {
      console.error(e)
      setError('An annotation change was not saved')
    })
  }

  const load = async (row: Annotation) => {
    const bundle = row.anchor.bundle!
    const put = async (attribution?: 'stamp') =>
      annotation.import(await AnnotationTransfer.parse(bundle), { history: false, attribution })
    const { annotations } = await put().catch(() => put('stamp'))
    const ref = annotations[0]?.ref ?? null
    sync.loaded.set(row.id, { ref, bundle, owner: row.user_id, at: Date.now() })
    if (ref) sync.rowOf.set(annotationKey(ref), row.id)
  }

  const unload = async (id: string) => {
    const ref = sync.loaded.get(id)?.ref
    sync.loaded.delete(id)
    if (!ref) return
    sync.rowOf.delete(annotationKey(ref))
    if (annotation.get(ref)) await annotation.delete(ref)
  }

  // Apply what is in the database: new, changed and deleted by other people
  useEffect(() => {
    if (!ready) return
    run(async () => {
      const latest = useReaderStore.getState().annotations
      const live = new Set(latest.map((r) => r.id))
      for (const id of [...sync.loaded.keys()]) if (!live.has(id)) await unload(id)
      for (const row of latest) {
        if (!row.anchor?.bundle || sync.loaded.get(row.id)?.bundle === row.anchor.bundle) continue
        await unload(row.id)
        await load(row)
      }
    })
  }, [ready, rows]) // eslint-disable-line react-hooks/exhaustive-deps

  const snapshot = async (ref: any, current: any) => {
    const bundle = AnnotationTransfer.stringify(await annotation.export({ refs: [ref] }))
    const index = pages.findIndex((p: any) => p.ref.objectNumber === current.page.objectNumber)
    return {
      bundle,
      data: {
        page_number: index + 1,
        content: current.contents || null,
        color: current.color || '#fef08a',
        anchor: { bundle }
      }
    }
  }

  useAnnotationEvent(
    (a: any) => a.onCreated,
    ({ annotation: made }: any) =>
      run(async () => {
        const current: any = annotation.get(made.ref)
        const key = annotationKey(made.ref)
        if (!userId || !current || current.subtype === 'popup' || sync.rowOf.has(key)) return
        const { bundle, data } = await snapshot(made.ref, current)
        const quoted = MARKUP.includes(current.subtype) && sync.quote && Date.now() - sync.quote.at < 3000
        const { annotation: row } = await api.createAnnotation(bookId, {
          ...data,
          type: current.subtype,
          selected_text: quoted ? sync.quote!.text : null
        })
        sync.loaded.set(row.id, { ref: made.ref, bundle, owner: userId, at: Date.now() })
        sync.rowOf.set(key, row.id)
        useReaderStore.getState().addAnnotation(row)
        if (current.subtype === 'text') {
          // open the note editor straight away
          interaction.activateTool('pointer')
          annotation.selection.select([made.ref])
        }
      })
  )

  useAnnotationEvent(
    (a: any) => a.onUpdated,
    ({ annotation: changed }: any) =>
      run(async () => {
        const id = sync.rowOf.get(annotationKey(changed.ref))
        const entry = id ? sync.loaded.get(id) : undefined
        const current: any = annotation.get(changed.ref)
        if (!id || !entry || !current) return
        if (entry.owner !== userId) {
          // not ours to change: put the saved version back
          const row = useReaderStore.getState().annotations.find((r) => r.id === id)
          if (row && Date.now() - entry.at > 1500) {
            await unload(id)
            await load(row)
          }
          return
        }
        const { bundle, data } = await snapshot(changed.ref, current)
        if (bundle === entry.bundle) return
        const { annotation: row } = await api.updateAnnotation(bookId, id, data)
        entry.bundle = bundle
        useReaderStore.getState().replaceAnnotation(row)
      })
  )

  useAnnotationEvent(
    (a: any) => a.onDeleted,
    ({ refs }: any) =>
      refs.forEach((ref: any) =>
        run(async () => {
          const key = annotationKey(ref)
          const id = sync.rowOf.get(key)
          if (!id || annotation.get(ref)) return // unknown, or re-imported since
          const owner = sync.loaded.get(id)?.owner
          sync.loaded.delete(id)
          sync.rowOf.delete(key)
          if (owner !== userId) {
            const row = useReaderStore.getState().annotations.find((r) => r.id === id)
            if (row) await load(row)
            return
          }
          await api.deleteAnnotation(bookId, id)
          useReaderStore.getState().removeAnnotation(id)
        })
      )
  )

  return error ? (
    <button
      onClick={() => setError('')}
      className="absolute left-3 top-3 z-30 rounded-lg bg-danger px-3 py-2 text-xs font-medium text-white shadow-lift"
    >
      {error} ✕
    </button>
  ) : null
}
