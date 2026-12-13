import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FileUp, Loader2 } from 'lucide-react'
import { api } from '../../lib/api'

export default function AddBookForm({ onCancel }: { onCancel: () => void }) {
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [fileName, setFileName] = useState('')

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const file = data.get('file') as File
    const url = String(data.get('pdf_url') || '').trim()

    if (!file.size) data.delete('file')
    if (!file.size && !url) return setError('Choose a PDF file or paste a link')
    data.set('is_public', data.has('private') ? 'false' : 'true')
    data.delete('private')

    setBusy(true)
    setError('')
    try {
      const { book } = await api.createBook(data)
      navigate(`/book/${book.id}`)
    } catch (err: any) {
      setError(err.message || 'Could not add the book')
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="card mb-10 animate-fade-in space-y-5 p-5 sm:p-7">
      <h3 className="text-xl font-semibold">Add a book</h3>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="b-title" className="label">Title</label>
          <input id="b-title" name="title" required maxLength={200} className="field" />
        </div>
        <div>
          <label htmlFor="b-author" className="label">Author <span className="font-normal text-muted">(optional)</span></label>
          <input id="b-author" name="author" maxLength={200} className="field" />
        </div>
      </div>

      <div>
        <span className="label">PDF</span>
        <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-line bg-paper px-4 py-4 transition hover:border-accent focus-within:ring-2 focus-within:ring-accent/40">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
            <FileUp className="h-5 w-5" />
          </span>
          <span className="min-w-0 text-sm">
            <span className="block truncate font-medium">{fileName || 'Choose a PDF file'}</span>
            <span className="text-muted">Uploads are the most reliable option</span>
          </span>
          <input
            name="file"
            type="file"
            accept="application/pdf,.pdf"
            className="sr-only"
            onChange={(e) => setFileName(e.target.files?.[0]?.name ?? '')}
          />
        </label>
      </div>

      <div>
        <label htmlFor="b-url" className="label">…or a link to a PDF</label>
        <input id="b-url" name="pdf_url" type="url" inputMode="url" placeholder="https://" className="field" />
        <p className="mt-1.5 text-xs text-muted">A linked PDF only opens if its website allows other sites to load it.</p>
      </div>

      <label className="flex cursor-pointer items-start gap-3 text-sm">
        <input name="private" type="checkbox" className="mt-0.5 h-5 w-5 rounded border-line accent-[rgb(var(--accent))]" />
        <span>
          <span className="font-medium">Private</span>
          <span className="block text-muted">Only you can open it.</span>
        </span>
      </label>

      {error && <p role="alert" className="text-sm text-danger">{error}</p>}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" onClick={onCancel} className="btn-ghost">Cancel</button>
        <button type="submit" disabled={busy} className="btn-primary">
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          {busy ? 'Adding…' : 'Add book'}
        </button>
      </div>
    </form>
  )
}
