import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, Link2, Lock, Users } from 'lucide-react'
import { api } from '../lib/api'
import { useAuthStore } from '../stores/authStore'
import DeleteBook from '../components/lobby/DeleteBook'
import BookCover from '../components/ui/BookCover'
import Logo from '../components/ui/Logo'
import ThemeToggle from '../components/ui/ThemeToggle'
import FullScreenStatus from '../components/ui/FullScreenStatus'
import type { Book } from '../types'

export default function BookLobby() {
  const { id } = useParams<{ id: string }>()
  const user = useAuthStore((s) => s.user)
  const [book, setBook] = useState<Book | null>(null)
  const [membership, setMembership] = useState<any>(null)
  const [onlineCount, setOnlineCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!id) return
    setLoading(true)
    api.getBook(id)
      .then((r) => {
        setBook(r.book)
        setMembership(r.membership)
        setOnlineCount(r.onlineCount)
      })
      .catch(() => setBook(null))
      .finally(() => setLoading(false))
  }, [id, user])

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${location.origin}/book/${id}`)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      window.prompt('Copy this link', `${location.origin}/book/${id}`)
    }
  }

  if (loading) return <FullScreenStatus>Loading book…</FullScreenStatus>

  if (!book) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-paper px-6 text-center">
        <h1 className="text-3xl font-semibold">Book not found</h1>
        <p className="max-w-sm text-muted">It may have been removed, or it’s private and you’re not signed in to the right account.</p>
        <Link to="/" className="btn-primary">Back to the shelf</Link>
      </div>
    )
  }

  const progress = Math.round((membership?.progress ?? 0) * 100)
  const lastPage = membership?.last_page ?? 1

  return (
    <div className="min-h-dvh bg-paper">
      <header className="border-b border-line pt-safe">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 pb-16 pt-6 sm:px-6 sm:pt-10">
        <Link to="/" className="mb-6 inline-flex items-center gap-1.5 rounded-lg py-2 text-sm text-muted hover:text-ink">
          <ArrowLeft className="h-4 w-4" /> All books
        </Link>

        <div className="grid gap-8 md:grid-cols-[260px_1fr] md:gap-12">
          <div className="mx-auto w-48 md:mx-0 md:w-full">
            <BookCover book={book} className="aspect-[3/4] w-full" />
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="chip"><Users className="h-3.5 w-3.5" /> {onlineCount} reading now</span>
              {!book.is_public && <span className="chip"><Lock className="h-3.5 w-3.5" /> Private</span>}
            </div>

            <h1 className="mt-4 text-balance text-3xl font-semibold leading-tight sm:text-4xl">{book.title}</h1>
            {book.author && <p className="mt-2 text-lg text-muted">by {book.author}</p>}
            {book.description && (
              <p className="mt-5 max-w-prose text-pretty leading-relaxed text-ink/85">{book.description}</p>
            )}

            {membership && (
              <div className="mt-8 max-w-sm">
                <div className="mb-2 flex justify-between text-sm">
                  <span className="text-muted">Your progress</span>
                  <span className="font-medium tabular-nums">{progress}% · page {lastPage}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-sunken" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
                  <div className="h-full rounded-full bg-accent" style={{ width: `${progress}%` }} />
                </div>
              </div>
            )}

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to={`/read/${book.id}`} className="btn-primary px-6">
                {membership ? 'Continue reading' : 'Start reading'}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <button type="button" onClick={copyLink} className="btn-quiet">
                {copied ? <Check className="h-4 w-4 text-accent" /> : <Link2 className="h-4 w-4" />}
                {copied ? 'Link copied' : 'Copy invite link'}
              </button>
            </div>

            {user && book.owner_id === user.id && <DeleteBook book={book} />}

            {!user && (
              <p className="mt-5 text-sm text-muted">
                You can read without an account.{' '}
                <Link to="/login" className="font-medium text-accent underline-offset-2 hover:underline">Sign in</Link>{' '}
                to highlight, chat and save your place.
              </p>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
