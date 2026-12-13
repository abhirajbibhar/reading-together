import type { Book } from '../../types'

/** A handful of warm, book-cloth colours. Same title always gets the same one. */
const CLOTHS = [
  ['#7c2d12', '#fed7aa'], ['#14532d', '#bbf7d0'], ['#1e3a5f', '#bfdbfe'],
  ['#581c87', '#e9d5ff'], ['#7f1d1d', '#fecaca'], ['#134e4a', '#99f6e4'],
  ['#78350f', '#fde68a'], ['#3f3f46', '#e4e4e7']
]

function pick(text: string) {
  let h = 0
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return CLOTHS[h % CLOTHS.length]
}

export default function BookCover({
  book,
  className = ''
}: {
  book: Pick<Book, 'title' | 'author' | 'cover_url'>
  className?: string
}) {
  if (book.cover_url) {
    return (
      <div className={`overflow-hidden rounded-[10px] shadow-lift ${className}`}>
        <img src={book.cover_url} alt="" className="h-full w-full object-cover" loading="lazy" />
      </div>
    )
  }
  const [bg, fg] = pick(book.title)
  return (
    <div
      className={`relative flex flex-col justify-between overflow-hidden rounded-[10px] p-[9%] shadow-lift ${className}`}
      style={{ background: bg, color: fg, containerType: 'inline-size' }}
      aria-hidden="true"
    >
      {/* spine shading */}
      <div className="absolute inset-y-0 left-0 w-[7%] bg-black/25" />
      <div className="absolute inset-y-0 left-[7%] w-px bg-white/20" />
      <div className="relative pl-[6%]">
        <div className="mb-[8%] h-px w-8 opacity-60" style={{ background: fg }} />
        <p className="line-clamp-4 font-display text-[clamp(1.05rem,8cqw,1.6rem)] font-semibold leading-tight">
          {book.title}
        </p>
      </div>
      {book.author && (
        <p className="relative line-clamp-1 pl-[6%] text-[clamp(0.6rem,2.6cqw,0.78rem)] uppercase tracking-[0.12em] opacity-80">
          {book.author}
        </p>
      )}
    </div>
  )
}
