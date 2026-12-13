export interface User {
  id: string;
  email: string;
  name: string;
  avatar_url?: string;
}

export interface Book {
  id: string;
  title: string;
  author?: string;
  description?: string;
  pdf_url: string;
  page_count: number;
  cover_url?: string;
  owner_id?: string;
  owner_name?: string;
  is_public: boolean;
  reader_count?: number;
  created_at: string;
}

/** A box in PDF page coordinates (points from the top-left corner) */
export interface PageRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface HighlightPage {
  page: number;
  rects: PageRect[];
}

export interface Annotation {
  id: string;
  book_id: string;
  user_id: string;
  user_name?: string;
  /** A PDF annotation subtype ('highlight', 'ink', 'text', …) or 'bookmark' */
  type: string;
  content?: string;
  color: string;
  page_number: number;
  selected_text?: string;
  anchor: {
    /** EmbedPDF export of one annotation, re-imported when the book opens */
    bundle?: string;
    /** Highlights saved by the earlier rectangle format */
    pages?: HighlightPage[];
  };
  created_at: string;
  thread_id?: string;
  reply_count?: number;
}

export interface Message {
  id: string;
  book_id: string;
  user_id: string;
  user_name?: string;
  body: string;
  page_number?: number | null;
  parent_id?: string | null;
  thread_id?: string | null;
  created_at: string;
}

export interface PresenceUser {
  id: string;
  name: string;
  page: number;
  progress: number;
  lastSeen: number;
}

export interface DictionaryEntry {
  word: string;
  phonetic?: string;
  phonetics?: { text?: string; audio?: string }[];
  meanings?: {
    partOfSpeech: string;
    definitions: {
      definition: string;
      example?: string;
      synonyms?: string[];
    }[];
  }[];
}
