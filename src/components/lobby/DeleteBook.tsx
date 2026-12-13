import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Loader2, Trash2 } from 'lucide-react'
import { api } from '../../lib/api'
import type { Book } from '../../types'

export default function DeleteBook({ book }: { book: Book }) {
  const navigate = useNavigate()
  const dialog = useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const remove = async () => {
    setBusy(true)
    setError('')
    try {
      await api.deleteBook(book.id)
      navigate('/', { replace: true })
    } catch (err) {
      setError((err as Error).message || 'Could not delete the book')
      setBusy(false)
    }
  }

  return (
    <div className="mt-6">
      <button
        type="button"
        className="btn-ghost -ml-4 !text-danger"
        onClick={() => {
          setError('')
          dialog.current?.showModal()
        }}
      >
        <Trash2 className="h-4 w-4" /> Delete book
      </button>

      <dialog
        ref={dialog}
        aria-labelledby="delete-title"
        onCancel={(e) => busy && e.preventDefault()}
        className="card m-auto w-[min(26rem,calc(100%-2rem))] p-5 text-ink backdrop:bg-black/50"
      >
        <h2 id="delete-title" className="break-words text-xl font-semibold">Delete “{book.title}”?</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          This removes the book, its highlights, discussions, chat and reading progress for everyone. You can’t undo it.
        </p>
        {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn-quiet" disabled={busy} onClick={() => dialog.current?.close()}>
            Cancel
          </button>
          <button type="button" className="btn bg-danger text-paper" disabled={busy} onClick={remove}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {busy ? 'Deleting…' : 'Delete book'}
          </button>
        </div>
      </dialog>
    </div>
  )
}
