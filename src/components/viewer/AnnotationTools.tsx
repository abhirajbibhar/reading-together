/** Tool bar, search, annotated-PDF download and the note editor */
import { useEffect, useRef, useState } from 'react'
import { saveFile, useDocuments } from '@embedpdf/react/runtime'
import { useInteraction, useInteractionState } from '@embedpdf/react/interaction'
import { annotationKey, useAnnotation, useAnnotationState } from '@embedpdf/react/annotation'
import { useSearch, useSearchState } from '@embedpdf/react/search'
import {
  ArrowUpRight, Brush, ChevronDown, ChevronUp, Circle, Download, Highlighter, MessageSquareText,
  Minus, MousePointer2, Pencil, Pentagon, Spline, Square, StickyNote, Strikethrough, Type,
  Underline, Waves, type LucideIcon
} from 'lucide-react'
import { useReaderStore } from '../../stores/readerStore'
import type { SyncState } from './AnnotationSync'

const TOOLS: [string, string, LucideIcon][] = [
  ['pointer', 'Select', MousePointer2], ['highlight', 'Highlight', Highlighter],
  ['underline', 'Underline', Underline], ['strikeout', 'Strikeout', Strikethrough],
  ['squiggly', 'Squiggly', Waves], ['ink', 'Pen', Pencil], ['ink-highlight', 'Marker', Brush],
  ['note', 'Note', StickyNote], ['free-text', 'Text box', Type], ['callout', 'Callout', MessageSquareText],
  ['square', 'Box', Square], ['circle', 'Ellipse', Circle], ['line', 'Line', Minus],
  ['arrow', 'Arrow', ArrowUpRight], ['polygon', 'Polygon', Pentagon], ['polyline', 'Polyline', Spline]
]

const SWATCHES = ['#facc15', '#4ade80', '#f472b6', '#60a5fa', '#fb923c']

const small = 'shrink-0 inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-muted hover:bg-sunken hover:text-ink disabled:opacity-40'

function Search() {
  const search = useSearch()
  const { hitCount, activeHitIndex } = useSearchState()
  const [text, setText] = useState('')
  const searched = useRef('')

  const run = (value: string) => {
    searched.current = value
    void search.search({ text: value })
  }

  return (
    <form
      className="flex min-w-0 flex-1 items-center gap-1"
      role="search"
      onSubmit={(e) => {
        e.preventDefault()
        if (text === searched.current) search.nextHit()
        else run(text)
      }}
    >
      <input
        type="search"
        value={text}
        autoFocus
        placeholder="Search this PDF"
        aria-label="Search this PDF"
        onChange={(e) => {
          setText(e.target.value)
          if (!e.target.value) run('')
        }}
        className="field !rounded-lg !py-1.5 sm:max-w-xs"
      />
      {text && text === searched.current && (
        <span className="shrink-0 px-1 text-xs tabular-nums text-muted">{hitCount ? `${activeHitIndex + 1}/${hitCount}` : 'None'}</span>
      )}
      <button type="button" className="icon-btn" aria-label="Previous match" disabled={!hitCount} onClick={() => search.previousHit()}>
        <ChevronUp className="h-4 w-4" />
      </button>
      <button type="button" className="icon-btn" aria-label="Next match" disabled={!hitCount} onClick={() => search.nextHit()}>
        <ChevronDown className="h-4 w-4" />
      </button>
    </form>
  )
}

export function AnnotationBar({ sync, canEdit, title }: { sync: SyncState; canEdit: boolean; title: string }) {
  const annotation = useAnnotation()
  const interaction = useInteraction()
  const { activeToolId } = useInteractionState()
  const { selected } = useAnnotationState()
  const documents = useDocuments()
  const toolsOpen = useReaderStore((s) => s.toolsOpen)
  const searchOpen = useReaderStore((s) => s.searchOpen)
  const [status, setStatus] = useState('')
  const [color, setColor] = useState(SWATCHES[0])

  const recolor = (value: string) => {
    setColor(value)
    if (selected.length) selected.forEach((a: any) => void annotation.update(a.ref, { color: value }))
    else if (activeToolId && activeToolId !== 'pointer') annotation.tools.updateDefaults(activeToolId, { color: value })
  }

  const download = async () => {
    setStatus('Preparing…')
    try {
      await sync.queue // include annotations still being applied
      saveFile(await documents.download(), `${title} (annotated).pdf`)
      setStatus('')
    } catch {
      setStatus('Export failed')
    }
  }

  const swatchGroup = (cls: string) => (
    <div className={`shrink-0 items-center gap-2 ${cls}`} role="group" aria-label="Colour">
      {SWATCHES.map((c) => (
        <button
          key={c}
          type="button"
          aria-label={`Colour ${c}`}
          aria-pressed={color === c}
          onClick={() => recolor(c)}
          className="h-7 w-7 rounded-full border border-black/10 transition aria-pressed:ring-2 aria-pressed:ring-accent aria-pressed:ring-offset-2 aria-pressed:ring-offset-surface"
          style={{ background: c }}
        />
      ))}
    </div>
  )

  const showTools = canEdit && toolsOpen
  if (!showTools && !searchOpen) return null

  return (
    <div className="shrink-0 border-b border-line bg-surface animate-fade-in">
      {showTools && (
        <div className="flex items-center gap-1 px-2 py-1.5">
        <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto no-scrollbar" role="toolbar" aria-label="Annotation tools">
          {TOOLS.map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              aria-pressed={activeToolId === id}
              aria-label={label}
              title={label}
              onClick={() => interaction.activateTool(id)}
              className="flex min-h-[48px] min-w-[52px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-lg px-1.5 text-[10px] font-medium text-muted transition hover:bg-sunken hover:text-ink aria-pressed:bg-accent-soft aria-pressed:text-accent lg:min-h-[36px] lg:min-w-0 lg:flex-row lg:gap-1.5 lg:px-2.5 lg:text-xs"
            >
              <Icon className="h-[18px] w-[18px]" />
              <span className="lg:inline">{label}</span>
            </button>
          ))}
          <span className="mx-1 h-6 w-px shrink-0 bg-line lg:hidden" />
          {swatchGroup('flex lg:hidden pr-2')}
        </div>
          <span className="hidden h-6 w-px shrink-0 bg-line lg:block" />
          {swatchGroup('hidden lg:flex')}
        </div>
      )}
      {searchOpen && (
        <div className={`flex items-center gap-2 px-2 py-1.5 ${showTools ? 'border-t border-line' : ''}`}>
          <Search />
          <button type="button" className={small} onClick={download} aria-label="Export annotated PDF" title="Export annotated PDF">
            <Download className="h-4 w-4" />
            <span className="hidden sm:inline">{status || 'Export PDF'}</span>
            {status && <span className="sm:hidden">{status}</span>}
          </button>
        </div>
      )}
    </div>
  )
}

/** Note / comment text of the selected annotation */
export function NoteEditor({ sync, userId }: { sync: SyncState; userId?: string }) {
  const annotation = useAnnotation()
  const { selected } = useAnnotationState()
  const current: any = selected.length === 1 ? selected[0] : null
  const key = current ? annotationKey(current.ref) : ''
  const [text, setText] = useState('')

  useEffect(() => setText(current?.contents ?? ''), [key, current?.contents])

  if (!current || !userId) return null
  const row = sync.rowOf.get(key)
  if (row && sync.loaded.get(row)?.owner !== userId) {
    return current.contents ? (
      <div className="absolute inset-x-3 bottom-20 z-30 rounded-2xl border border-line bg-surface p-3 text-sm shadow-lift sm:inset-x-auto sm:right-3 sm:w-72">
        {current.contents}
      </div>
    ) : null
  }

  return (
    <div className="absolute inset-x-3 bottom-20 z-30 rounded-2xl border border-line bg-surface p-2.5 shadow-lift sm:inset-x-auto sm:right-3 sm:w-72">
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Add a note…"
        rows={3}
        className="field !rounded-lg !p-2.5"
      />
      <div className="mt-1.5 flex justify-between">
        <button type="button" className={`${small} !text-danger`} onClick={() => void annotation.selection.delete()}>
          Delete
        </button>
        <button type="button" className={`${small} !text-accent`} onClick={() => void annotation.update(current.ref, { contents: text })}>
          Save note
        </button>
      </div>
    </div>
  )
}
