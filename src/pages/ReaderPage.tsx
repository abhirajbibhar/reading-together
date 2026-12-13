import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import {
  MessageSquare, MessagesSquare, Users, Bookmark, ChevronLeft, X,
  PenLine, Search
} from 'lucide-react'
import { api } from '../lib/api'
import { useAuthStore } from '../stores/authStore'
import { useReaderStore } from '../stores/readerStore'
import EmbedPDFViewer from '../components/viewer/EmbedPDFViewer'
import BookmarksPanel from '../components/annotations/BookmarksPanel'
import DefinitionPopup from '../components/viewer/DefinitionPopup'
import PresenceBar from '../components/presence/PresenceBar'
import ChatPanel from '../components/chat/ChatPanel'
import ThemeToggle from '../components/ui/ThemeToggle'
import FullScreenStatus from '../components/ui/FullScreenStatus'
import DiscussionPanel from '../components/annotations/DiscussionPanel'


type Panel = 'chat' | 'discussions' | 'bookmarks' | 'readers'

const PANELS: { key: Panel; label: string; icon: typeof MessageSquare }[] = [
  { key: 'chat', label: 'Chat', icon: MessageSquare },
  { key: 'discussions', label: 'Threads', icon: MessagesSquare },
  { key: 'bookmarks', label: 'Bookmarks', icon: Bookmark },
  { key: 'readers', label: 'Readers', icon: Users }
]

/** Run `task` now and then every `ms`, skipping while the tab is hidden */
function usePolling(task: (isCurrent: () => boolean) => void, ms: number, deps: unknown[]) {
  useEffect(() => {
    let active = true
    const run = () => task(() => active)
    run()
    const timer = window.setInterval(() => {
      if (!document.hidden) run()
    }, ms)
    return () => {
      active = false
      clearInterval(timer)
    }
  }, deps) // eslint-disable-line react-hooks/exhaustive-deps
}

export default function ReaderPage() {
  const { id } = useParams<{ id: string }>()
  const user = useAuthStore((s) => s.user)
  const {
    book, setBook, currentPage, progress, pageCount, viewerReady,
    messages, setMessages, addMessage,
    readers, setReaders, sidebar, setSidebar,
    followingId, setFollowing, jumpTo,
    definition, setDefinition,
    toolsOpen, setToolsOpen, searchOpen, setSearchOpen
  } = useReaderStore()

  const [loading, setLoading] = useState(true)
  const [membership, setMembership] = useState<any>(null)

  // Load book metadata (non-blocking for PDF)
  useEffect(() => {
    if (!id) return
    let cancelled = false
    useReaderStore.getState().resetSession()
    // The annotation tray starts open where there is room for it
    useReaderStore.getState().setToolsOpen(window.innerWidth >= 1024)
    setLoading(true)

    api.getBook(id)
      .then((r) => {
        if (cancelled) return
        setBook(r.book)
        setMembership(r.membership)
      })
      .catch(console.error)
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [id, setBook])

  // Other readers' highlights
  usePolling((isCurrent) => {
    if (!id || !book) return
    const before = useReaderStore.getState().revision
    api.getAnnotations(id)
      .then((r) => {
        const state = useReaderStore.getState()
        if (isCurrent() && state.revision === before) state.setAnnotations(r.annotations)
      })
      .catch(() => {})
  }, 10000, [id, book?.id])

  // Live chat, only while it is open
  usePolling((isCurrent) => {
    if (!id || sidebar !== 'chat') return
    api.getMessages(id)
      .then((r) => { if (isCurrent()) setMessages(r.messages) })
      .catch(() => {})
  }, 4000, [id, sidebar])

  // Presence heartbeat (keeps running in a background tab so you stay listed)
  useEffect(() => {
    if (!id) return
    let active = true
    const beat = async () => {
      const state = useReaderStore.getState()
      try {
        // Don't report a position until the saved one has been restored
        if (user && state.viewerReady) {
          await api.updatePresence(id, state.currentPage, state.progress)
        }
        const r = await api.getPresence(id)
        if (active) setReaders(r.readers)
      } catch (err) {
        // The owner may have deleted the book while we were reading it
        if (active && (err as Error).message === 'Book not found') setBook(null)
        // Anything else: the next beat retries
      }
    }
    const soon = window.setTimeout(beat, 500) // debounces fast scrolling
    const timer = window.setInterval(beat, followingId ? 4000 : 8000)
    return () => {
      active = false
      clearTimeout(soon)
      clearInterval(timer)
    }
  }, [id, user, currentPage, viewerReady, followingId, setReaders, setBook])

  const others = readers.filter((r) => r.id !== user?.id)
  const followed = others.find((r) => r.id === followingId)

  // Follow mode: move when the person we follow moves
  useEffect(() => {
    if (followed) jumpTo(followed.page)
  }, [followingId, followed?.page, jumpTo]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (followingId && !followed) setFollowing(null) // they left
  }, [followingId, followed, setFollowing])

  const handleDefine = async (text: string) => {
    const word = text.trim().split(/\s+/)[0]?.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '')
    if (!word) return
    try {
      const data = await api.define(word)
      setDefinition(data)
    } catch {
      setDefinition([{ word, meanings: [{ partOfSpeech: '—', definitions: [{ definition: 'No definition found.' }] }] }])
    }
  }

  const goToPage = (page: number) => {
    setFollowing(null)
    jumpTo(page)
    if (window.innerWidth < 640) setSidebar(null) // the panel covers the PDF on phones
  }

  if (loading || !book || book.id !== id) {
    if (loading) return <FullScreenStatus>Preparing the reader…</FullScreenStatus>
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-paper px-6 text-center">
        <h1 className="text-3xl font-semibold">Book not found</h1>
        <p className="text-muted">It may have been deleted by its owner.</p>
        <Link to="/" className="btn-primary">Back to the shelf</Link>
      </div>
    )
  }

  const initialPage = membership?.last_page || 1
  const togglePanel = (key: Panel) => setSidebar(sidebar === key ? null : key)
  const active = PANELS.find((p) => p.key === sidebar)

  return (
    <div className="flex h-dvh flex-col bg-sunken pt-safe">
      {/* Top bar */}
      <header className="relative z-20 flex h-14 shrink-0 items-center gap-1 border-b border-line bg-surface px-2 sm:px-3">
        <Link to={`/book/${book.id}`} className="icon-btn" aria-label="Back to book page" title="Back">
          <ChevronLeft className="h-5 w-5" />
        </Link>
        <div className="min-w-0 flex-1 px-1">
          <h1 className="truncate font-display text-[15px] font-semibold leading-tight">{book.title}</h1>
          <p className="truncate text-xs tabular-nums text-muted">
            Page {currentPage}{pageCount ? ` of ${pageCount}` : ''}
            {progress > 0 && ` · ${Math.round(progress * 100)}%`}
          </p>
        </div>

        <button
          type="button"
          className="icon-btn"
          aria-pressed={searchOpen}
          aria-label="Search in PDF"
          title="Search"
          onClick={() => setSearchOpen(!searchOpen)}
        >
          <Search className="h-[18px] w-[18px]" />
        </button>
        {user && (
          <button
            type="button"
            className="icon-btn"
            aria-pressed={toolsOpen}
            aria-label="Annotation tools"
            title="Annotation tools"
            onClick={() => setToolsOpen(!toolsOpen)}
          >
            <PenLine className="h-[18px] w-[18px]" />
          </button>
        )}

        {/* Panels live in the top bar on larger screens, and in the bottom bar on phones */}
        <div className="mx-1 hidden h-6 w-px bg-line sm:block" />
        <nav className="hidden items-center gap-0.5 sm:flex" aria-label="Panels">
          {PANELS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              className="icon-btn relative"
              aria-pressed={sidebar === key}
              aria-label={label}
              title={label}
              onClick={() => togglePanel(key)}
            >
              <Icon className="h-[18px] w-[18px]" />
              {key === 'readers' && others.length > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold text-accent-ink">
                  {others.length}
                </span>
              )}
            </button>
          ))}
        </nav>
        <div className="mx-1 hidden h-6 w-px bg-line sm:block" />
        <ThemeToggle />

        {/* Reading progress */}
        <div className="absolute inset-x-0 -bottom-px h-0.5 bg-transparent" aria-hidden="true">
          <div className="h-full bg-accent transition-[width] duration-300" style={{ width: `${Math.round(progress * 100)}%` }} />
        </div>
      </header>

      {/* Viewer + side panel */}
      <div className="relative flex min-h-0 flex-1">
        <div className="relative min-w-0 flex-1">
          <EmbedPDFViewer
            pdfUrl={book.pdf_url}
            bookId={book.id}
            initialPage={initialPage}
            title={book.title}
            onDefine={handleDefine}
          />

          {followed && (
            <div className="absolute left-1/2 top-3 z-20 flex max-w-[92%] -translate-x-1/2 items-center gap-2 rounded-full bg-accent py-1.5 pl-4 pr-2 text-sm text-accent-ink shadow-lift animate-fade-in">
              <span className="truncate">Following {followed.name}</span>
              <button onClick={() => setFollowing(null)} className="shrink-0 rounded-full bg-black/20 px-3 py-1 text-xs font-semibold hover:bg-black/30">
                Stop
              </button>
            </div>
          )}

          {definition && <DefinitionPopup data={definition} onClose={() => setDefinition(null)} />}
        </div>

        {sidebar && (
          <>
            {/* Phones: dim the page behind the sheet */}
            <button
              type="button"
              aria-label="Close panel"
              className="fixed inset-0 z-30 bg-black/40 animate-fade-in sm:hidden"
              onClick={() => setSidebar(null)}
            />
            <aside
              aria-label={active?.label}
              className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] top-[16dvh] z-40 flex animate-sheet-up flex-col rounded-t-3xl border border-line bg-surface shadow-sheet
                         sm:static sm:inset-auto sm:z-10 sm:w-[22rem] sm:shrink-0 sm:animate-none sm:rounded-none sm:border-0 sm:border-l sm:shadow-none"
            >
              <div className="relative flex items-center justify-between px-4 pb-2 pt-4 sm:py-3">
                <span className="absolute left-1/2 top-1.5 h-1 w-10 -translate-x-1/2 rounded-full bg-line sm:hidden" aria-hidden="true" />
                <h2 className="text-lg font-semibold">{active?.label}</h2>
                <button onClick={() => setSidebar(null)} className="icon-btn -mr-2" aria-label="Close panel">
                  <X className="h-[18px] w-[18px]" />
                </button>
              </div>
              <div className="min-h-0 flex-1 border-t border-line">
                {sidebar === 'chat' && (
                  <ChatPanel
                    messages={messages}
                    onJumpToPage={goToPage}
                    onSend={async (body) => {
                      if (!user) return
                      const r = await api.sendMessage(id!, { body, page_number: currentPage })
                      addMessage(r.message)
                    }}
                  />
                )}
                {sidebar === 'discussions' && <DiscussionPanel bookId={id!} onJumpToPage={goToPage} />}
                {sidebar === 'bookmarks' && <BookmarksPanel bookId={id!} onJumpToPage={goToPage} />}
                {sidebar === 'readers' && (
                  <PresenceBar readers={others} currentPage={currentPage} followingId={followingId} onFollow={setFollowing} />
                )}
              </div>
            </aside>
          </>
        )}
      </div>

      {/* Phone navigation */}
      <nav
        aria-label="Panels"
        className="relative z-40 grid shrink-0 grid-cols-4 border-t border-line bg-surface pb-safe sm:hidden"
      >
        {PANELS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            aria-pressed={sidebar === key}
            onClick={() => togglePanel(key)}
            className="relative flex h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-muted transition aria-pressed:text-accent"
          >
            <span className="relative">
              <Icon className="h-5 w-5" />
              {key === 'readers' && others.length > 0 && (
                <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold text-accent-ink">
                  {others.length}
                </span>
              )}
            </span>
            {label}
            {sidebar === key && <span className="absolute inset-x-6 top-0 h-0.5 rounded-full bg-accent" />}
          </button>
        ))}
      </nav>
    </div>
  )
}
