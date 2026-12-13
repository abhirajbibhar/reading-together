/**
 * Fully custom EmbedPDF V3 headless viewer for Reading Together.
 * Text selection, saved highlights, zoom, page navigation.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Viewer, DocumentGate, usePageList } from '@embedpdf/react/runtime'
import { Stage, useStage, useStageState } from '@embedpdf/react/stage'
import { RenderLayer } from '@embedpdf/react/render'
import {
  SelectionHandles,
  SelectionLayer,
  useSelection,
  useSelectionState
} from '@embedpdf/react/selection'
import { AnnotationLayer, useAnnotation } from '@embedpdf/react/annotation'
import { SearchLayer } from '@embedpdf/react/search'
import AnnotationSync, { newSyncState, type SyncState } from './AnnotationSync'
import { AnnotationBar, NoteEditor } from './AnnotationTools'
import { BookA, ChevronLeft, ChevronRight, Highlighter, Minus, Plus, Strikethrough, Underline, X } from 'lucide-react'
import { engine, plugins, urlSource } from '../../lib/pdf'
import { useReaderStore } from '../../stores/readerStore'
import { useAuthStore } from '../../stores/authStore'

interface Props {
  pdfUrl: string
  bookId: string
  title: string
  initialPage?: number
  onDefine: (text: string) => void
}

/** Restore the last-read page, then keep the store in step with the stage */
function PageSync({ initialPage }: { initialPage: number }) {
  const stage = useStage()
  const { currentPageIndex, pageCount } = useStageState()
  const setPosition = useReaderStore((s) => s.setPosition)
  const target = useRef<number | null>(null)
  const arrived = useRef(false)

  useEffect(() => {
    if (pageCount <= 0) return
    if (target.current === null) {
      target.current = Math.max(0, Math.min(initialPage - 1, pageCount - 1))
      if (target.current > 0) stage.goToPage(target.current, { behavior: 'instant' })
    }
    // Until the jump lands the stage still says page 1. Reporting that would
    // overwrite the saved position.
    if (!arrived.current) {
      if (target.current > 0 && currentPageIndex === 0) return
      arrived.current = true
    }
    const page = currentPageIndex + 1
    setPosition(page, page / pageCount, pageCount)
  }, [stage, currentPageIndex, pageCount, initialPage, setPosition])

  return null
}

/** Carries "go to page" and "follow reader" requests from outside the viewer */
function JumpController() {
  const stage = useStage()
  const jump = useReaderStore((s) => s.jumpRequest)

  useEffect(() => {
    if (jump) stage.goToPage(jump.page - 1)
  }, [stage, jump])

  return null
}

function ViewerControls() {
  const stage = useStage()
  const { zoomLevel, currentPageIndex, pageCount } = useStageState()
  const btn = 'flex h-10 w-10 items-center justify-center rounded-full text-ink transition hover:bg-sunken disabled:opacity-30'

  return (
    <div
      className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-0.5 whitespace-nowrap rounded-full border border-line bg-surface/95 p-1 shadow-lift backdrop-blur"
      role="group"
      aria-label="Page and zoom controls"
    >
      <button type="button" className={btn} onClick={() => stage.zoomOut()} aria-label="Zoom out" title="Zoom out">
        <Minus className="h-4 w-4" />
      </button>
      <span className="w-11 text-center text-xs tabular-nums text-muted" aria-live="polite">{Math.round(zoomLevel * 100)}%</span>
      <button type="button" className={btn} onClick={() => stage.zoomIn()} aria-label="Zoom in" title="Zoom in">
        <Plus className="h-4 w-4" />
      </button>
      <span className="mx-1 h-5 w-px bg-line" />
      <button
        type="button"
        className={btn}
        disabled={currentPageIndex <= 0}
        onClick={() => stage.goToPage(currentPageIndex - 1)}
        aria-label="Previous page"
        title="Previous page"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>
      <span className="min-w-[3.25rem] px-0.5 text-center text-sm font-medium tabular-nums">
        {currentPageIndex + 1}<span className="text-muted"> / {pageCount || '…'}</span>
      </span>
      <button
        type="button"
        className={btn}
        disabled={currentPageIndex >= pageCount - 1}
        onClick={() => stage.goToPage(currentPageIndex + 1)}
        aria-label="Next page"
        title="Next page"
      >
        <ChevronRight className="h-5 w-5" />
      </button>
    </div>
  )
}

/**
 * EmbedPDF has no HTML text layer, so window.getSelection() is always empty.
 * The selection has to be read through the selection plugin.
 */
function SelectionToolbar({
  sync,
  canMark,
  onDefine
}: {
  sync: SyncState
  canMark: boolean
  onDefine: (text: string) => void
}) {
  const selection = useSelection()
  const annotation = useAnnotation()
  const { hasSelection, isSelecting, range } = useSelectionState()
  const [error, setError] = useState('')

  useEffect(() => setError(''), [range])

  if (!hasSelection || isSelecting) return null
  const canCopy = selection.canCopy()

  const mark = async (tool: string) => {
    try {
      sync.quote = canCopy ? { text: (await selection.readText()).trim(), at: Date.now() } : null
      await annotation.createFromSelection(tool)
    } catch {
      setError('Could not mark the text')
    }
  }

  const define = async () => {
    try {
      onDefine(await selection.readText())
    } catch {
      setError('Could not read the selection')
    }
  }

  const MARKS = [
    ['highlight', 'Highlight', Highlighter],
    ['underline', 'Underline', Underline],
    ['strikeout', 'Strikeout', Strikethrough]
  ] as const
  const item = 'flex h-11 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-white transition hover:bg-white/15'

  return (
    <div
      className="absolute bottom-[4.25rem] left-1/2 z-30 flex max-w-[calc(100%-1rem)] -translate-x-1/2 items-center gap-0.5 overflow-x-auto rounded-full bg-[#2a2420] p-1 shadow-lift animate-fade-in no-scrollbar"
      role="toolbar"
      aria-label="Selected text"
    >
      {canMark ? (
        MARKS.map(([tool, label, Icon]) => (
          <button key={tool} type="button" onClick={() => mark(tool)} className={item} aria-label={label} title={label}>
            <Icon className="h-[18px] w-[18px]" />
            <span className="hidden sm:inline">{label}</span>
          </button>
        ))
      ) : (
        <span className="px-3 text-xs text-white/70">Sign in to mark text</span>
      )}
      {canCopy && (
        <button type="button" onClick={define} className={item}>
          <BookA className="h-[18px] w-[18px]" />
          Define
        </button>
      )}
      {error && <span className="px-2 text-xs text-red-300">{error}</span>}
      <button type="button" onClick={() => selection.clear()} className={`${item} !px-2.5`} aria-label="Clear selection" title="Clear">
        <X className="h-4 w-4" />
      </button>
    </div>
  )
}

/** Highlights stored in our database, drawn over the page */
function SavedHighlights({
  pageIndex,
  toPixels
}: {
  pageIndex: number
  toPixels: (point: { x: number; y: number }) => { x: number; y: number }
}) {
  const annotations = useReaderStore((s) => s.annotations)

  return (
    <>
      {annotations.flatMap((a) => {
        if (a.type !== 'highlight') return []
        const rects = a.anchor?.pages?.find((p) => p.page === pageIndex + 1)?.rects ?? []
        return rects.map((r, i) => {
          const from = toPixels({ x: r.x, y: r.y })
          const to = toPixels({ x: r.x + r.width, y: r.y + r.height })
          return (
            <div
              key={`${a.id}-${i}`}
              style={{
                position: 'absolute',
                left: from.x,
                top: from.y,
                width: to.x - from.x,
                height: to.y - from.y,
                background: a.color,
                opacity: 0.6,
                mixBlendMode: 'multiply',
                pointerEvents: 'none'
              }}
            />
          )
        })
      })}
    </>
  )
}

export default function EmbedPDFViewer({
  pdfUrl,
  bookId,
  title,
  initialPage = 1,
  onDefine
}: Props) {
  const user = useAuthStore((s) => s.user)
  const [sync] = useState(newSyncState)
  const documents = useMemo(() => [{ source: urlSource(pdfUrl, bookId) }], [pdfUrl, bookId])

  return (
    <Viewer
      key={bookId}
      engine={engine}
      plugins={plugins}
      initialDocuments={documents}
      identity={user ? { userId: user.id, displayName: user.name } : undefined}
    >
      <div className="h-full w-full">
        <DocumentGate
          fallback={
            <div className="flex h-full flex-col items-center justify-center gap-3 text-muted" role="status">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-accent border-t-transparent" />
              <p className="text-sm">Opening PDF…</p>
            </div>
          }
          locked={() => (
            <p className="flex h-full items-center justify-center p-6 text-center text-sm text-muted">
              This PDF is password-protected, which the reader doesn’t support yet.
            </p>
          )}
          error={(document) => (
            <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center" role="alert">
              <p className="font-display text-xl font-semibold">Couldn’t open this PDF</p>
              <p className="max-w-sm text-sm text-muted">{document.error.message}</p>
              <p className="max-w-sm text-xs text-muted">A linked PDF only loads if its website allows other sites to load it. Uploading the file works every time.</p>
            </div>
          )}
        >
          <div className="h-full flex flex-col">
          <AnnotationBar sync={sync} canEdit={!!user} title={title} />
          <div className="relative flex-1 min-h-0">
          <PageSync initialPage={initialPage} />
          <JumpController />

          <Stage style={{ height: '100%', width: '100%' }} overlay={<SelectionHandles />}>
            {(page) => (
              <>
                <RenderLayer />
                <SavedHighlights
                  pageIndex={page.pageIndex}
                  toPixels={(point) => page.transform.toPixels(point)}
                />
                <SearchLayer />
                <SelectionLayer />
                <AnnotationLayer />
              </>
            )}
          </Stage>

          <ViewerControls />
          <SelectionToolbar sync={sync} canMark={!!user} onDefine={onDefine} />
          <NoteEditor sync={sync} userId={user?.id} />
          <AnnotationSync bookId={bookId} userId={user?.id} sync={sync} />
          </div>
          </div>
        </DocumentGate>
      </div>
    </Viewer>
  )
}
