import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, Highlighter, Lock, MessagesSquare, Plus, Users, LogOut } from 'lucide-react'
import { api } from '../lib/api'
import { useAuthStore } from '../stores/authStore'
import AddBookForm from '../components/lobby/AddBookForm'
import BookCover from '../components/ui/BookCover'
import Logo from '../components/ui/Logo'
import ThemeToggle from '../components/ui/ThemeToggle'
import type { Book } from '../types'

const FEATURES = [
  { icon: Highlighter, title: 'Mark it up', text: 'Highlight, underline and note any passage. Everyone sees it live.' },
  { icon: MessagesSquare, title: 'Talk it through', text: 'Every annotation becomes its own discussion thread.' },
  { icon: Users, title: 'See who’s here', text: 'Follow a friend page by page, or just read side by side.' }
]

function BookSkeleton() {
  return (
    <div className="animate-pulse" aria-hidden="true">
      <div className="aspect-[3/4] rounded-[10px] bg-sunken" />
      <div className="mt-3 h-4 w-3/4 rounded bg-sunken" />
      <div className="mt-2 h-3 w-1/2 rounded bg-sunken" />
    </div>
  )
}

export default function HomePage() {
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const [books, setBooks] = useState<Book[]>([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [adding, setAdding] = useState(false)

  useEffect(() => {
    setLoading(true)
    setFailed(false)
    api.listBooks()
      .then((r) => setBooks(r.books))
      .catch(() => setFailed(true))
      .finally(() => setLoading(false))
  }, [user]) // private books appear and disappear with sign-in

  return (
    <div className="min-h-dvh bg-paper">
      <header className="sticky top-0 z-20 border-b border-line bg-paper/85 pt-safe backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Logo />
          <div className="flex items-center gap-1">
            <ThemeToggle />
            {user ? (
              <>
                <span className="hidden max-w-[10rem] truncate px-2 text-sm text-muted sm:block">{user.name}</span>
                <button onClick={logout} className="icon-btn" aria-label="Log out" title="Log out">
                  <LogOut className="h-[18px] w-[18px]" />
                </button>
              </>
            ) : (
              <Link to="/login" className="btn-primary ml-1 !min-h-[40px] px-4">Sign in</Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
        {!user && (
          <section className="py-12 sm:py-20">
            <p className="eyebrow mb-4">Shared reading, for PDFs</p>
            <h1 className="max-w-2xl text-balance text-4xl font-semibold leading-[1.08] sm:text-6xl">
              Read the same page, <span className="text-accent">together.</span>
            </h1>
            <p className="mt-5 max-w-xl text-pretty text-lg leading-relaxed text-muted">
              Open a book with friends, a class or a book club. Highlight what moves you and talk about it right on the page.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/login" className="btn-primary px-6">Get started</Link>
              <a href="#books" className="btn-quiet px-6">Browse shared books</a>
            </div>
            <ul className="mt-14 grid gap-4 sm:grid-cols-3">
              {FEATURES.map(({ icon: Icon, title, text }) => (
                <li key={title} className="card p-5">
                  <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h2 className="text-lg font-semibold">{title}</h2>
                  <p className="mt-1 text-sm leading-relaxed text-muted">{text}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section id="books" className={user ? 'pt-8 sm:pt-12' : 'pt-4'}>
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-semibold sm:text-3xl">{user ? 'The shelf' : 'Shared books'}</h2>
              <p className="mt-1 text-muted">
                {user
                  ? `Welcome back, ${user.name.split(' ')[0]}. Pick up where you left off, or start something new.`
                  : 'Open any public book to read along.'}
              </p>
            </div>
            {user && !adding && (
              <button onClick={() => setAdding(true)} className="btn-primary">
                <Plus className="h-4 w-4" /> Add book
              </button>
            )}
          </div>

          {user && adding && <AddBookForm onCancel={() => setAdding(false)} />}

          {loading ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4">
              {Array.from({ length: 4 }, (_, i) => <BookSkeleton key={i} />)}
            </div>
          ) : failed ? (
            <div className="card p-10 text-center">
              <p className="mb-4 text-muted">We couldn’t load the books. The server may be waking up.</p>
              <button className="btn-quiet" onClick={() => location.reload()}>Try again</button>
            </div>
          ) : books.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line px-6 py-14 text-center">
              <BookOpen className="mx-auto mb-4 h-10 w-10 text-muted" />
              <p className="font-display text-xl">The shelf is empty</p>
              <p className="mx-auto mt-1 max-w-sm text-muted">
                {user ? 'Add the first PDF and invite someone to read it with you.' : 'Sign in to add the first book.'}
              </p>
              {!user && <Link to="/login" className="btn-primary mt-5">Sign in</Link>}
            </div>
          ) : (
            <ul className="grid grid-cols-2 gap-x-4 gap-y-9 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4">
              {books.map((book) => (
                <li key={book.id}>
                  <Link to={`/book/${book.id}`} className="group block rounded-xl">
                    <div className="relative transition duration-200 group-hover:-translate-y-1">
                      <BookCover book={book} className="aspect-[3/4] w-full" />
                    </div>
                    <h3 className="mt-3.5 line-clamp-2 text-base font-semibold leading-snug group-hover:text-accent">
                      {book.title}
                    </h3>
                    {book.author && <p className="mt-0.5 line-clamp-1 text-sm text-muted">{book.author}</p>}
                    <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted">
                      <Users className="h-3.5 w-3.5" />
                      {book.reader_count ?? 0} {book.reader_count === 1 ? 'reader' : 'readers'}
                      {!book.is_public && (
                        <span className="ml-1.5 inline-flex items-center gap-1 rounded-full bg-sunken px-2 py-0.5 font-medium">
                          <Lock className="h-3 w-3" /> Private
                        </span>
                      )}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  )
}
