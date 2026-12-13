import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Bookmark, BookmarkPlus, Trash2 } from 'lucide-react'
import { api } from '../../lib/api'
import { useAuthStore } from '../../stores/authStore'
import { useReaderStore } from '../../stores/readerStore'

interface Props {
  bookId: string
  onJumpToPage: (page: number) => void
}

export default function BookmarksPanel({ bookId, onJumpToPage }: Props) {
  const user = useAuthStore((s) => s.user)
  const annotations = useReaderStore((s) => s.annotations)
  const currentPage = useReaderStore((s) => s.currentPage)
  const [naming, setNaming] = useState(false)
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const mine = annotations
    .filter((a) => a.type === 'bookmark' && a.user_id === user?.id)
    .sort((a, b) => a.page_number - b.page_number)
  const marked = mine.some((b) => b.page_number === currentPage)

  if (!user) {
    return (
      <p className="p-6 text-center text-sm text-muted">
        <Link to="/login" className="font-medium text-accent hover:underline">Sign in</Link> to save bookmarks
      </p>
    )
  }

  const add = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    try {
      const { annotation } = await api.createAnnotation(bookId, {
        type: 'bookmark',
        page_number: currentPage,
        content: name.trim() || `Page ${currentPage}`,
        anchor: {}
      })
      useReaderStore.getState().addAnnotation(annotation)
      setNaming(false)
      setName('')
    } catch {
      setError('Could not save the bookmark')
    }
  }

  const remove = async (id: string) => {
    setError('')
    try {
      await api.deleteAnnotation(bookId, id)
      useReaderStore.getState().removeAnnotation(id)
    } catch {
      setError('Could not remove the bookmark')
    }
  }

  return (
    <div className="h-full space-y-3 overflow-y-auto p-3">
      {naming ? (
        <form onSubmit={add} className="space-y-2">
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={`Page ${currentPage}`}
            aria-label="Bookmark name"
            maxLength={100}
            className="field"
          />
          <div className="flex gap-2">
            <button type="submit" className="btn-primary flex-1">Save</button>
            <button type="button" onClick={() => setNaming(false)} className="btn-ghost">Cancel</button>
          </div>
        </form>
      ) : (
        <button type="button" onClick={() => setNaming(true)} disabled={marked} className="btn-primary w-full">
          <BookmarkPlus className="h-4 w-4" />
          {marked ? `Page ${currentPage} is bookmarked` : `Bookmark page ${currentPage}`}
        </button>
      )}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}

      {mine.length === 0 ? (
        <div className="flex flex-col items-center px-4 py-10 text-center">
          <Bookmark className="mb-3 h-9 w-9 text-line" />
          <p className="text-sm text-muted">Bookmark a page to find your way back to it.</p>
        </div>
      ) : (
        <ul className="divide-y divide-line">
          {mine.map((b) => (
            <li key={b.id} className="flex items-center gap-2 py-1">
              <button type="button" className="min-h-[44px] min-w-0 flex-1 text-left" onClick={() => onJumpToPage(b.page_number)}>
                <span className="block truncate text-sm font-medium">{b.content || 'Bookmark'}</span>
                <span className="text-xs text-muted">Page {b.page_number}</span>
              </button>
              <button type="button" className="icon-btn hover:!text-danger" onClick={() => remove(b.id)} aria-label={`Remove ${b.content || 'bookmark'}`}>
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
