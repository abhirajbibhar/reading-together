import { Users } from 'lucide-react'
import Avatar from '../ui/Avatar'
import type { PresenceUser } from '../../types'

interface Props {
  readers: PresenceUser[]
  currentPage: number
  followingId: string | null
  onFollow: (id: string | null) => void
}

export default function PresenceBar({ readers, currentPage, followingId, onFollow }: Props) {
  if (readers.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center px-8 text-center">
        <Users className="mb-3 h-9 w-9 text-line" />
        <p className="font-display text-lg">Just you for now</p>
        <p className="mt-1 text-sm text-muted">Send the book’s invite link. Friends appear here while they read.</p>
      </div>
    )
  }
  return (
    <ul className="h-full space-y-1 overflow-y-auto p-2">
      {readers.map((r) => {
        const following = r.id === followingId
        return (
          <li key={r.id} className="flex items-center gap-3 rounded-xl p-2 hover:bg-sunken">
            <span className="relative">
              <Avatar id={r.id} name={r.name} />
              <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-surface bg-green-500" title="Online" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{r.name}</p>
              <p className="text-xs text-muted">
                Page {r.page}
                {r.page === currentPage && <span className="ml-1 font-medium text-accent">· with you</span>}
              </p>
            </div>
            <button
              type="button"
              aria-pressed={following}
              onClick={() => onFollow(following ? null : r.id)}
              className={`min-h-[40px] rounded-lg px-3 text-xs font-semibold transition ${
                following ? 'bg-accent text-accent-ink' : 'bg-accent-soft text-accent hover:brightness-95'
              }`}
            >
              {following ? 'Following' : 'Follow'}
            </button>
          </li>
        )
      })}
    </ul>
  )
}
