/**
 * EmbedPDF V3 engine + plugins (shared across the app)
 * Docs: https://www.embedpdf.com/docs/headless/react
 */
import { localEngine } from '@embedpdf/engine'
import { stagePlugin } from '@embedpdf/react/stage'
import { renderPlugin } from '@embedpdf/react/render'
import { interactionPlugin } from '@embedpdf/react/interaction'
import { selectionPlugin } from '@embedpdf/react/selection'
import { annotationPlugin } from '@embedpdf/react/annotation'
import { searchPlugin } from '@embedpdf/react/search'
import { authHeaders } from './api'

// Create once – safe under SSR, starts the worker on first open
export const engine = localEngine()

export const plugins = [
  stagePlugin(),
  renderPlugin(),
  interactionPlugin(),
  selectionPlugin(),
  annotationPlugin({
    tools: [
      { id: 'arrow', extends: 'line', defaults: { lineEndings: { start: 'none', end: 'closed-arrow' } } }
    ]
  }),
  searchPlugin()
]

/** Build an OpenInput source from a URL (lazy fetch) */
export function urlSource(url: string, id?: string) {
  return async (signal?: AbortSignal) => {
    // Uploaded files live behind our API, so private ones need the token
    const headers = url.startsWith('/api/') ? authHeaders() : undefined
    const response = await fetch(url, { signal, headers })
    if (!response.ok) throw new Error(`Failed to fetch PDF: ${response.status}`)
    const bytes = new Uint8Array(await response.arrayBuffer())
    return { kind: 'bytes' as const, id: id || url, bytes }
  }
}
