import { useEffect, useState, useRef } from 'react'
import { MessageSquare, ChevronRight, ArrowLeft, Send, Download } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { api } from '../../lib/api'
import { useAuthStore } from '../../stores/authStore'

interface Discussion {
  thread_id: string
  annotation_id: string
  page_number: number
  type: string
  color: string
  selected_text?: string
  content?: string
  author_name: string
  reply_count: number
  last_reply_at?: string
  created_at: string
}

interface Props {
  bookId: string
  onJumpToPage?: (page: number) => void
}

export default function DiscussionPanel({ bookId, onJumpToPage }: Props) {
  const user = useAuthStore((s) => s.user)
  const [discussions, setDiscussions] = useState<Discussion[]>([])
  const [loading, setLoading] = useState(true)
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null)
  const [thread, setThread] = useState<any>(null)
  const [messages, setMessages] = useState<any[]>([])
  const [reply, setReply] = useState('')
  const [reactions, setReactions] = useState<{ emoji: string; count: number; mine: boolean }[]>([])
  const [sending, setSending] = useState(false)
  const [notice, setNotice] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)

  const loadDiscussions = () => {
    api.getDiscussions(bookId)
      .then((r) => setDiscussions(r.discussions))
      .catch(console.error)
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadDiscussions()
    const timer = window.setInterval(() => {
      if (!document.hidden) loadDiscussions()
    }, 6000)
    return () => clearInterval(timer)
  }, [bookId])

  useEffect(() => {
    if (!activeThreadId) return
    let active = true // ignore responses for a thread we've left
    setThread(null)
    setMessages([])
    const load = () =>
      api.getThread(bookId, activeThreadId)
        .then((r) => {
          if (!active) return
          setThread(r.thread)
          setMessages(r.messages)
          setReactions((r as any).reactions ?? [])
        })
        .catch(console.error)
    load()
    const timer = window.setInterval(() => {
      if (!document.hidden) load()
    }, 5000)
    return () => {
      active = false
      clearInterval(timer)
    }
  }, [activeThreadId, bookId])

  const lastMessageId = messages[messages.length - 1]?.id
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [lastMessageId])

  const react = async (emoji: string) => {
    if (!user || !thread) return
    try {
      await api.react(bookId, thread.annotation_id, emoji)
      const r: any = await api.getThread(bookId, thread.id)
      setReactions(r.reactions)
    } catch (err) {
      console.error(err)
    }
  }

  const sendReply = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!reply.trim() || !user || !activeThreadId) return
    setSending(true)
    try {
      const r = await api.replyToThread(bookId, activeThreadId, reply.trim())
      setMessages((m) => [...m, r.message])
      setReply('')
      loadDiscussions()
    } catch (err) {
      console.error(err)
    } finally {
      setSending(false)
    }
  }

  const download = (kind: 'annotations' | 'discussions' | 'pack') => {
    const token = localStorage.getItem('rt_token')
    const url = api.exportUrl(bookId, kind)
    // open with auth via temporary fetch + blob
    fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
      .then(async (res) => {
        if (!res.ok) throw new Error('Export failed')
        const blob = await res.blob()
        const a = document.createElement('a')
        a.href = URL.createObjectURL(blob)
        a.download =
          kind === 'discussions'
            ? `discussions.md`
            : kind === 'pack'
              ? `reading-together-export.json`
              : `annotations.json`
        a.click()
        // Revoking at once can cancel the download in some browsers
        setTimeout(() => URL.revokeObjectURL(a.href), 1000)
      })
      .catch((err) => setNotice(err.message || 'Export failed'))
  }

  // ---------- Thread detail view ----------
  if (activeThreadId) {
    return (
      <div className="flex flex-col h-full">
        <div className="flex items-center gap-2 border-b border-line px-2 py-2">
          <button
            onClick={() => setActiveThreadId(null)}
            className="icon-btn" aria-label="Back to threads"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium truncate">
              {thread ? `Page ${thread.page_number}` : 'Loading…'}
            </p>
            {thread?.selected_text && (
              <p className="truncate text-xs text-muted">“{thread.selected_text}”</p>
            )}
          </div>
          {thread && onJumpToPage && (
            <button
              onClick={() => onJumpToPage(thread.page_number)}
              className="shrink-0 px-2 text-xs font-semibold text-accent hover:underline"
            >
              Go to page
            </button>
          )}
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-3">
          {/* Root annotation card */}
          {thread && (
            <div
              className="rounded-xl border border-line bg-paper p-3"
              style={{ borderLeftWidth: 4, borderLeftColor: thread.color || '#fef08a' }}
            >
              <p className="mb-1 text-xs capitalize text-muted">
                {thread.annotation_author} · {thread.annotation_type}
              </p>
              {thread.selected_text && (
                <p className="mb-1 font-display text-sm italic">
                  “{thread.selected_text}”
                </p>
              )}
              {thread.annotation_content && (
                <p className="text-sm">{thread.annotation_content}</p>
              )}
            </div>
          )}

          {thread && (
            <div className="flex gap-1">
              {['👍', '❤️', '😂', '🤔'].map((emoji) => {
                const r = reactions.find((x) => x.emoji === emoji)
                return (
                  <button
                    key={emoji}
                    type="button"
                    disabled={!user}
                    onClick={() => react(emoji)}
                    className={`min-h-[36px] rounded-full border px-3 text-sm ${
                      r?.mine ? 'border-accent bg-accent-soft' : 'border-line'
                    }`}
                  >
                    {emoji} {r?.count ?? 0}
                  </button>
                )
              })}
            </div>
          )}

          {messages.map((m) => (
            <div key={m.id} className="text-sm">
              <div className="flex items-baseline gap-2">
                <span className="font-semibold">
                  {m.user_name}
                </span>
                <span className="text-xs text-muted">
                  {formatDistanceToNow(new Date(m.created_at), { addSuffix: true })}
                </span>
              </div>
              <p className="mt-0.5 whitespace-pre-wrap break-words text-ink/90">
                {m.body}
              </p>
            </div>
          ))}
          <div ref={bottomRef} />
        </div>

        <form onSubmit={sendReply} className="border-t border-line p-3">
          {user ? (
            <div className="flex gap-2">
              <input
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                placeholder="Reply to this discussion…"
                aria-label="Reply" className="field !rounded-full"
              />
              <button
                type="submit"
                disabled={sending || !reply.trim()}
                className="btn-primary !min-h-[44px] !w-11 shrink-0 !rounded-full !px-0" aria-label="Send reply"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <p className="text-center text-sm text-muted">Sign in to reply</p>
          )}
        </form>
      </div>
    )
  }

  // ---------- List view ----------
  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-1.5">
        <span className="text-xs text-muted">{discussions.length} {discussions.length === 1 ? 'thread' : 'threads'}</span>
        <div className="flex gap-1">
          <button
            onClick={() => download('discussions')}
            className="inline-flex min-h-[40px] items-center gap-1 rounded-lg px-2 text-xs font-medium text-muted hover:bg-sunken hover:text-ink"
            title="Export discussions as Markdown"
          >
            <Download className="w-3.5 h-3.5" /> MD
          </button>
          <button
            onClick={() => download('annotations')}
            className="inline-flex min-h-[40px] items-center gap-1 rounded-lg px-2 text-xs font-medium text-muted hover:bg-sunken hover:text-ink"
            title="Export annotations JSON"
          >
            <Download className="w-3.5 h-3.5" /> JSON
          </button>
          <button
            onClick={() => download('pack')}
            className="inline-flex min-h-[40px] items-center gap-1 rounded-lg px-2 text-xs font-medium text-muted hover:bg-sunken hover:text-ink"
            title="Full export pack"
          >
            <Download className="w-3.5 h-3.5" /> Pack
          </button>
        </div>
      </div>

      {notice && <p role="alert" className="px-3 py-2 text-xs text-danger">{notice}</p>}
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <p className="text-center text-sm text-muted py-8">Loading discussions…</p>
        ) : discussions.length === 0 ? (
          <div className="text-center py-10 px-4">
            <MessageSquare className="mx-auto mb-3 h-9 w-9 text-line" />
            <p className="text-sm text-muted">
              Mark up the PDF — every annotation becomes a discussion thread.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {discussions.map((d) => (
              <li key={d.thread_id}>
                <button
                  onClick={() => setActiveThreadId(d.thread_id)}
                  className="flex min-h-[56px] w-full gap-2.5 px-3 py-3 text-left transition hover:bg-sunken"
                >
                  <div
                    className="w-1 rounded-full shrink-0 self-stretch"
                    style={{ background: d.color || '#fef08a' }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="mb-0.5 flex items-center gap-2 text-xs text-muted">
                      <span>p.{d.page_number}</span>
                      <span>·</span>
                      <span>{d.author_name}</span>
                      {d.reply_count > 0 && (
                        <>
                          <span>·</span>
                          <span className="font-medium text-accent">{d.reply_count} {d.reply_count === 1 ? 'reply' : 'replies'}</span>
                        </>
                      )}
                    </div>
                    {d.selected_text && (
                      <p className="text-sm line-clamp-2">
                        “{d.selected_text}”
                      </p>
                    )}
                    {d.content && !d.selected_text && (
                      <p className="text-sm line-clamp-2">{d.content}</p>
                    )}
                    {!d.content && !d.selected_text && <p className="text-sm capitalize">{d.type}</p>}
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 self-center text-muted" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
