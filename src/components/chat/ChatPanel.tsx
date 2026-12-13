import { useState, useRef, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { MessageSquare, Send } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import type { Message } from '../../types'
import { useAuthStore } from '../../stores/authStore'

interface Props {
  messages: Message[]
  onSend: (body: string) => Promise<void>
  onJumpToPage: (page: number) => void
}

export default function ChatPanel({ messages, onSend, onJumpToPage }: Props) {
  const user = useAuthStore((s) => s.user)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)
  const lastId = messages[messages.length - 1]?.id

  // Scroll only for a new message, not on every poll
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [lastId])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!text.trim() || !user) return
    setSending(true)
    setError('')
    try {
      await onSend(text.trim())
      setText('')
    } catch {
      setError('Message not sent. Try again.')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 space-y-3 overflow-y-auto p-3" aria-live="polite">
        {messages.length === 0 && (
          <div className="flex flex-col items-center px-6 py-12 text-center">
            <MessageSquare className="mb-3 h-9 w-9 text-line" />
            <p className="font-display text-lg">Say hello</p>
            <p className="mt-1 text-sm text-muted">Messages here are seen by everyone reading this book.</p>
          </div>
        )}
        {messages.map((m) => {
          const mine = m.user_id === user?.id
          return (
            <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
              <div className="mb-0.5 flex items-baseline gap-2 px-1 text-xs text-muted">
                {!mine && <span className="font-semibold text-ink">{m.user_name || 'Reader'}</span>}
                <span>{formatDistanceToNow(new Date(m.created_at), { addSuffix: true })}</span>
                {m.page_number != null && (
                  <button type="button" onClick={() => onJumpToPage(m.page_number!)} className="font-medium text-accent hover:underline">
                    p.{m.page_number}
                  </button>
                )}
              </div>
              <p
                className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${
                  mine ? 'rounded-br-md bg-accent text-accent-ink' : 'rounded-bl-md bg-sunken'
                }`}
              >
                {m.body}
              </p>
            </div>
          )
        })}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={submit} className="border-t border-line p-3">
        {error && <p role="alert" className="mb-2 text-xs text-danger">{error}</p>}
        {user ? (
          <div className="flex gap-2">
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Message the room…"
              aria-label="Message"
              maxLength={2000}
              className="field !rounded-full"
            />
            <button type="submit" disabled={sending || !text.trim()} className="btn-primary !min-h-[44px] !w-11 shrink-0 !rounded-full !px-0" aria-label="Send">
              <Send className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <p className="text-center text-sm text-muted">
            <Link to="/login" className="font-medium text-accent hover:underline">Sign in</Link> to chat
          </p>
        )}
      </form>
    </div>
  )
}
