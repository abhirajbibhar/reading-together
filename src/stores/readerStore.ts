import { create } from 'zustand';
import type { Annotation, Message, PresenceUser, Book } from '../types';

/** State that belongs to one reading session and must not leak into the next book */
const freshSession = {
  book: null,
  currentPage: 1,
  progress: 0,
  pageCount: 0,
  viewerReady: false,
  jumpRequest: null,
  followingId: null,
  annotations: [],
  revision: 0,
  messages: [],
  readers: [],
  definition: null,
  sidebar: null,
  toolsOpen: false,
  searchOpen: false
};

interface ReaderState {
  book: Book | null;
  currentPage: number;
  progress: number;
  pageCount: number;
  /** True once the PDF is open and the saved page has been restored */
  viewerReady: boolean;
  /** Ask the viewer to scroll; `n` makes repeat requests for one page distinct */
  jumpRequest: { page: number; n: number } | null;
  followingId: string | null;
  annotations: Annotation[];
  messages: Message[];
  /** Bumped by local writes so an older poll response is discarded */
  revision: number;
  readers: PresenceUser[];
  definition: any | null;
  sidebar: 'chat' | 'discussions' | 'readers' | 'bookmarks' | null;
  darkMode: boolean;
  toolsOpen: boolean;
  searchOpen: boolean;

  resetSession: () => void;
  setBook: (book: Book | null) => void;
  setPosition: (page: number, progress: number, pageCount: number) => void;
  jumpTo: (page: number) => void;
  setFollowing: (id: string | null) => void;
  setAnnotations: (a: Annotation[]) => void;
  addAnnotation: (a: Annotation) => void;
  replaceAnnotation: (a: Annotation) => void;
  removeAnnotation: (id: string) => void;
  setMessages: (m: Message[]) => void;
  addMessage: (m: Message) => void;
  setReaders: (r: PresenceUser[]) => void;
  setDefinition: (d: any | null) => void;
  setSidebar: (s: 'chat' | 'discussions' | 'readers' | 'bookmarks' | null) => void;
  toggleDark: () => void;
  setToolsOpen: (open: boolean) => void;
  setSearchOpen: (open: boolean) => void;
}

export const useReaderStore = create<ReaderState>((set) => ({
  ...freshSession,
  darkMode: (() => {
    const stored = localStorage.getItem('rt_dark')
    return stored === null ? window.matchMedia('(prefers-color-scheme: dark)').matches : stored === '1'
  })(),

  resetSession: () => set(freshSession),
  setBook: (book) => set({ book }),
  setPosition: (currentPage, progress, pageCount) =>
    set({ currentPage, progress, pageCount, viewerReady: true }),
  jumpTo: (page) => set((s) => ({ jumpRequest: { page, n: (s.jumpRequest?.n ?? 0) + 1 } })),
  setFollowing: (followingId) => set({ followingId }),
  setAnnotations: (annotations) => set({ annotations }),
  addAnnotation: (a) =>
    set((s) => ({ annotations: [...s.annotations, a], revision: s.revision + 1 })),
  replaceAnnotation: (a) =>
    set((s) => ({
      annotations: s.annotations.map((x) => (x.id === a.id ? { ...x, ...a } : x)),
      revision: s.revision + 1
    })),
  removeAnnotation: (id) =>
    set((s) => ({ annotations: s.annotations.filter((x) => x.id !== id), revision: s.revision + 1 })),
  setMessages: (messages) => set({ messages }),
  addMessage: (m) => set((s) => ({ messages: [...s.messages, m] })),
  setReaders: (readers) => set({ readers }),
  setDefinition: (definition) => set({ definition }),
  setSidebar: (sidebar) => set({ sidebar }),
  setToolsOpen: (toolsOpen) => set({ toolsOpen }),
  setSearchOpen: (searchOpen) => set({ searchOpen }),
  toggleDark: () =>
    set((s) => {
      const next = !s.darkMode;
      localStorage.setItem('rt_dark', next ? '1' : '0');
      document.documentElement.classList.toggle('dark', next);
      return { darkMode: next };
    })
}));
