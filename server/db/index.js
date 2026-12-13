/** SQLite (built into Node 22.13+). The schema is created on first start. */
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
dotenv.config({ path: path.join(ROOT, '.env') });

export const DB_PATH = path.resolve(ROOT, process.env.DATABASE_PATH || 'data/reading.db');
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

// UUID v4 in plain SQL
const ID = `TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' ||
  substr(hex(randomblob(2)), 2) || '-' || substr('89ab', 1 + (random() & 3), 1) ||
  substr(hex(randomblob(2)), 2) || '-' || hex(randomblob(6))))`;
// ISO 8601 UTC, so the browser reads times correctly
const TIME = `TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))`;

const schema = `
CREATE TABLE IF NOT EXISTS users (
  id ${ID},
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  avatar_url TEXT,
  created_at ${TIME}
);
CREATE TABLE IF NOT EXISTS books (
  id ${ID},
  title TEXT NOT NULL,
  author TEXT,
  description TEXT,
  pdf_url TEXT NOT NULL,
  page_count INTEGER DEFAULT 0,
  cover_url TEXT,
  owner_id TEXT REFERENCES users(id),
  is_public INTEGER DEFAULT 1,
  created_at ${TIME}
);
CREATE TABLE IF NOT EXISTS book_memberships (
  book_id TEXT REFERENCES books(id) ON DELETE CASCADE,
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  role TEXT DEFAULT 'reader',
  last_page INTEGER DEFAULT 1,
  progress REAL DEFAULT 0,
  last_seen ${TIME},
  PRIMARY KEY (book_id, user_id)
);
CREATE TABLE IF NOT EXISTS annotations (
  id ${ID},
  book_id TEXT REFERENCES books(id) ON DELETE CASCADE,
  user_id TEXT REFERENCES users(id),
  type TEXT NOT NULL,
  content TEXT,
  color TEXT DEFAULT '#fef08a',
  page_number INTEGER NOT NULL,
  selected_text TEXT,
  anchor TEXT NOT NULL, -- JSON
  created_at ${TIME},
  updated_at ${TIME}
);
CREATE TABLE IF NOT EXISTS threads (
  id ${ID},
  annotation_id TEXT REFERENCES annotations(id) ON DELETE CASCADE,
  book_id TEXT REFERENCES books(id) ON DELETE CASCADE,
  created_at ${TIME}
);
CREATE TABLE IF NOT EXISTS messages (
  id ${ID},
  book_id TEXT REFERENCES books(id) ON DELETE CASCADE,
  thread_id TEXT REFERENCES threads(id) ON DELETE CASCADE, -- null = book/page chat
  page_number INTEGER, -- null = book-wide chat
  user_id TEXT REFERENCES users(id),
  body TEXT NOT NULL,
  parent_id TEXT REFERENCES messages(id),
  created_at ${TIME}
);
CREATE TABLE IF NOT EXISTS reactions (
  id ${ID},
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  user_id TEXT REFERENCES users(id),
  emoji TEXT NOT NULL,
  created_at ${TIME},
  UNIQUE(target_type, target_id, user_id, emoji)
);
CREATE INDEX IF NOT EXISTS idx_annotations_book ON annotations(book_id);
CREATE INDEX IF NOT EXISTS idx_threads_annotation ON threads(annotation_id);
CREATE INDEX IF NOT EXISTS idx_messages_thread ON messages(thread_id);
CREATE INDEX IF NOT EXISTS idx_messages_page ON messages(book_id, page_number);
`;

const sqlite = new DatabaseSync(DB_PATH);
sqlite.exec('PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
sqlite.exec(schema);

const toSql = (v) => (typeof v === 'boolean' ? Number(v) : v ?? null);

function fromSql(record) {
  const row = { ...record };
  if (typeof row.anchor === 'string') row.anchor = JSON.parse(row.anchor);
  if ('is_public' in row) row.is_public = Boolean(row.is_public);
  return row;
}

/** Run one statement. Placeholders are $1, $2, … matching `params`. */
function query(sql, params = []) {
  const statement = sqlite.prepare(sql);
  const args = params.length
    ? [Object.fromEntries(params.map((v, i) => [`$${i + 1}`, toSql(v)]))]
    : [];
  if (/^\s*select\b/i.test(sql) || /\breturning\b/i.test(sql)) {
    const rows = statement.all(...args).map(fromSql);
    return { rows, rowCount: rows.length };
  }
  return { rows: [], rowCount: Number(statement.run(...args).changes) };
}

/** `fn` must be synchronous, so no other request can slip in between its statements. */
function transaction(fn) {
  sqlite.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    sqlite.exec('COMMIT');
    return result;
  } catch (err) {
    sqlite.exec('ROLLBACK');
    throw err;
  }
}

export default { query, transaction, close: () => sqlite.close() };
