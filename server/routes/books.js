import { Router } from 'express';
import { randomUUID } from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import multer from 'multer';
import db from '../db/index.js';
import { requireAuth, optionalAuth } from '../middleware/auth.js';
import { forgetPresence } from './presence.js';

const router = Router();

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const UPLOAD_DIR = path.resolve(ROOT, process.env.UPLOAD_DIR || 'PDFs');
const MAX_UPLOAD_MB = Number(process.env.MAX_UPLOAD_MB) || 25;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_MB * 1024 * 1024, files: 1 }
});

// Parses multipart requests; JSON requests pass straight through
function pdfUpload(req, res, next) {
  upload.single('file')(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ error: `PDF is larger than ${MAX_UPLOAD_MB} MB` });
    }
    console.error(err);
    res.status(400).json({ error: 'Upload failed' });
  });
}

// List public books + user's books
router.get('/', optionalAuth, async (req, res) => {
  try {
    let query = `
      SELECT b.*, u.name as owner_name,
             (SELECT COUNT(*) FROM book_memberships bm WHERE bm.book_id = b.id) as reader_count
      FROM books b
      LEFT JOIN users u ON b.owner_id = u.id
      WHERE b.is_public = true
    `;
    const params = [];
    if (req.user) {
      query += ` OR b.owner_id = $1 OR EXISTS (
        SELECT 1 FROM book_memberships bm WHERE bm.book_id = b.id AND bm.user_id = $1
      )`;
      params.push(req.user.id);
    }
    query += ' ORDER BY b.created_at DESC LIMIT 50';
    const { rows } = await db.query(query, params);
    res.json({ books: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to list books' });
  }
});

// Create book: either an uploaded PDF (multipart field "file") or a pdf_url
router.post('/', requireAuth, pdfUpload, async (req, res) => {
  let savedFile = null;
  try {
    const { author, description, page_count, cover_url, is_public } = req.body || {};
    const title = String(req.body?.title || '').trim();
    let pdfUrl = String(req.body?.pdf_url || '').trim();

    if (!title) return res.status(400).json({ error: 'Title is required' });

    const id = randomUUID();
    if (req.file) {
      if (!req.file.buffer.subarray(0, 1024).includes('%PDF-')) {
        return res.status(400).json({ error: 'That file is not a PDF' });
      }
      await fs.mkdir(UPLOAD_DIR, { recursive: true });
      savedFile = path.join(UPLOAD_DIR, `${id}.pdf`);
      await fs.writeFile(savedFile, req.file.buffer);
      pdfUrl = `/api/books/${id}/file`;
    } else if (!/^(https?:\/\/|\/(?!\/|api\/))/i.test(pdfUrl)) {
      return res.status(400).json({ error: 'Upload a PDF or give an http(s) PDF link' });
    }

    const isPublic = is_public !== false && is_public !== 'false';
    const { rows } = await db.query(
      `INSERT INTO books (id, title, author, description, pdf_url, page_count, cover_url, owner_id, is_public)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       RETURNING *`,
      [id, title, author || null, description || null, pdfUrl, page_count || 0, cover_url || null, req.user.id, isPublic]
    );
    savedFile = null; // the row now owns the file
    // Auto-join owner
    await db.query(
      `INSERT INTO book_memberships (book_id, user_id, role) VALUES ($1,$2,'owner')
       ON CONFLICT DO NOTHING`,
      [id, req.user.id]
    );
    res.status(201).json({ book: rows[0] });
  } catch (err) {
    console.error(err);
    if (savedFile) await fs.rm(savedFile, { force: true }).catch(() => {});
    res.status(500).json({ error: 'Failed to create book' });
  }
});

// Serve an uploaded PDF (access and id format are checked by requireBookAccess)
router.get('/:id/file', (req, res) => {
  res.sendFile(`${req.params.id}.pdf`, { root: UPLOAD_DIR }, (err) => {
    if (err && !res.headersSent) res.status(404).json({ error: 'File not found' });
  });
});

// Get single book + user progress
router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const { rows } = await db.query(
      `SELECT b.*, u.name as owner_name
       FROM books b
       LEFT JOIN users u ON b.owner_id = u.id
       WHERE b.id = $1`,
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Book not found' });

    let membership = null;
    if (req.user) {
      const m = await db.query(
        `SELECT last_page, progress, last_seen FROM book_memberships
         WHERE book_id = $1 AND user_id = $2`,
        [req.params.id, req.user.id]
      );
      membership = m.rows[0] || null;
    }

    // Online count (simple: last_seen within 2 min)
    const online = await db.query(
      `SELECT COUNT(*) AS count FROM book_memberships
       WHERE book_id = $1 AND last_seen > strftime('%Y-%m-%dT%H:%M:%fZ','now','-2 minutes')`,
      [req.params.id]
    );

    res.json({
      book: rows[0],
      membership,
      onlineCount: parseInt(online.rows[0].count, 10)
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch book' });
  }
});

// Delete a book and everything in its reading room (owner only)
router.delete('/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  try {
    const { rows } = db.query('SELECT owner_id, pdf_url FROM books WHERE id = $1', [id]);
    if (!rows[0]) return res.status(404).json({ error: 'Book not found' });
    if (rows[0].owner_id !== req.user.id) {
      return res.status(403).json({ error: 'Only the owner can delete this book' });
    }

    db.transaction(() => {
      // Reactions have no foreign key, so they don't cascade with the book
      db.query(
        `DELETE FROM reactions WHERE target_type = 'annotation'
         AND target_id IN (SELECT id FROM annotations WHERE book_id = $1)`,
        [id]
      );
      // Cascades to memberships, annotations, threads and messages
      db.query('DELETE FROM books WHERE id = $1', [id]);
    });
    forgetPresence(id);

    if (rows[0].pdf_url === `/api/books/${id}/file`) {
      await fs.rm(path.join(UPLOAD_DIR, `${id}.pdf`), { force: true }).catch(console.error);
    }
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete book' });
  }
});

// Update reading progress
router.post('/:id/progress', requireAuth, async (req, res) => {
  try {
    const { page, progress } = req.body;
    await db.query(
      `INSERT INTO book_memberships (book_id, user_id, last_page, progress, last_seen)
       VALUES ($1, $2, $3, $4, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
       ON CONFLICT (book_id, user_id)
       DO UPDATE SET last_page = $3, progress = $4, last_seen = strftime('%Y-%m-%dT%H:%M:%fZ','now')`,
      [req.params.id, req.user.id, page || 1, progress || 0]
    );
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update progress' });
  }
});

export default router;
