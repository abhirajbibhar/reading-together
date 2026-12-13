import { X, Volume2 } from 'lucide-react'
import type { DictionaryEntry } from '../../types'

interface Props {
  data: DictionaryEntry[]
  onClose: () => void
}

export default function DefinitionPopup({ data, onClose }: Props) {
  if (!data?.length) return null
  const entry = data[0]
  const audio = entry.phonetics?.find((p) => p.audio)?.audio

  return (
    <div
      role="dialog"
      aria-label={`Definition of ${entry.word}`}
      className="fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-50 flex max-h-[55dvh] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-lift animate-sheet-up
                 sm:inset-x-auto sm:bottom-auto sm:right-6 sm:top-24 sm:max-h-[70dvh] sm:w-96"
    >
      <div className="flex shrink-0 items-start justify-between gap-2 border-b border-line px-4 py-3">
        <div className="min-w-0">
          <h3 className="truncate text-2xl font-semibold">{entry.word}</h3>
          {entry.phonetic && (
            <p className="flex items-center gap-1 text-sm text-muted">
              {entry.phonetic}
              {audio && (
                <button
                  onClick={() => new Audio(audio.startsWith('http') ? audio : `https:${audio}`).play()}
                  className="icon-btn !h-8 !w-8"
                  aria-label="Play pronunciation"
                >
                  <Volume2 className="h-4 w-4" />
                </button>
              )}
            </p>
          )}
        </div>
        <button onClick={onClose} className="icon-btn -mr-2 -mt-1" aria-label="Close definition">
          <X className="h-[18px] w-[18px]" />
        </button>
      </div>
      <div className="space-y-5 overflow-y-auto p-4">
        {entry.meanings?.map((m, i) => (
          <div key={i}>
            <p className="eyebrow mb-1.5">{m.partOfSpeech}</p>
            {m.definitions.map((d, j) => (
              <div key={j} className="mb-3 last:mb-0">
                <p className="text-sm leading-relaxed">{d.definition}</p>
                {d.example && <p className="mt-1 text-sm italic text-muted">“{d.example}”</p>}
                {d.synonyms && d.synonyms.length > 0 && (
                  <p className="mt-1 text-xs text-muted">Similar: {d.synonyms.join(', ')}</p>
                )}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
