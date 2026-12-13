import { Router } from 'express';
import db from '../db/index.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';

const router = Router();

/**
 * Export all annotations as JSON
 * GET /api/books/:id/export/annotations
 */
router.get('/:id/export/annotations', optionalAuth, async (req, res) => {
  try {
    const { rows: bookRows } = await db.query(
      `SELECT id, title, author FROM books WHERE id = $1`,
      [req.params.id]
    );
    if (!bookRows[0]) return res.status(404).json({ error: 'Book not found' });

    const { rows } = await db.query(
      `SELECT a.id, a.type, a.content, a.color, a.page_number,
              a.selected_text, a.anchor, a.created_at,
              u.name as author
       FROM annotations a
       JOIN users u ON u.id = a.user_id
       WHERE a.book_id = $1
       ORDER BY a.page_number, a.created_at`,
      [req.params.id]
    );

    const payload = {
      book: bookRows[0],
      exportedAt: new Date().toISOString(),
      annotationCount: rows.length,
      annotations: rows
    };

    res.setHeader('Content-Disposition', `attachment; filename="annotations-${bookRows[0].id.slice(0, 8)}.json"`);
    res.json(payload);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Export failed' });
  }
});

/**
 * Export discussions as Markdown
 * GET /api/books/:id/export/discussions
 */
router.get('/:id/export/discussions', optionalAuth, async (req, res) => {
  try {
    const { rows: bookRows } = await db.query(
      `SELECT id, title, author FROM books WHERE id = $1`,
      [req.params.id]
    );
    if (!bookRows[0]) return res.status(404).json({ error: 'Book not found' });
    const book = bookRows[0];

    const { rows: discussions } = await db.query(
      `SELECT t.id as thread_id,
              a.page_number, a.type, a.color, a.selected_text, a.content as note,
              a.created_at as annotated_at,
              u.name as author
       FROM threads t
       JOIN annotations a ON a.id = t.annotation_id
       JOIN users u ON u.id = a.user_id
       WHERE t.book_id = $1 AND a.type <> 'bookmark'
       ORDER BY a.page_number, a.created_at`,
      [req.params.id]
    );

    const lines = [];
    lines.push(`# Discussions — ${book.title}`);
    if (book.author) lines.push(`*by ${book.author}*`);
    lines.push('');
    lines.push(`Exported: ${new Date().toISOString()}`);
    lines.push('');
    lines.push('---');
    lines.push('');

    if (discussions.length === 0) {
      lines.push('_No discussions yet._');
    }

    for (const d of discussions) {
      lines.push(`## Page ${d.page_number} — ${d.type}`);
      lines.push('');
      if (d.selected_text) {
        lines.push(`> ${d.selected_text.replace(/\n/g, '\n> ')}`);
        lines.push('');
      }
      if (d.note) {
        lines.push(`**Note by ${d.author}:** ${d.note}`);
        lines.push('');
      }
      lines.push(`*Annotated by ${d.author} on ${new Date(d.annotated_at).toLocaleString()}*`);
      lines.push('');

      const { rows: msgs } = await db.query(
        `SELECT m.body, m.created_at, m.parent_id, u.name as user_name
         FROM messages m
         JOIN users u ON u.id = m.user_id
         WHERE m.thread_id = $1
         ORDER BY m.created_at ASC`,
        [d.thread_id]
      );

      if (msgs.length === 0) {
        lines.push('_No replies yet._');
      } else {
        lines.push('### Replies');
        lines.push('');
        for (const m of msgs) {
          const indent = m.parent_id ? '  ' : '';
          lines.push(`${indent}**${m.user_name}** (${new Date(m.created_at).toLocaleString()}):`);
          lines.push(`${indent}${m.body}`);
          lines.push('');
        }
      }
      lines.push('---');
      lines.push('');
    }

    const md = lines.join('\n');
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="discussions-${book.id.slice(0, 8)}.md"`
    );
    res.send(md);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Export failed' });
  }
});

/**
 * Combined export pack (JSON with annotations + nested discussions)
 * GET /api/books/:id/export/pack
 */
router.get('/:id/export/pack', optionalAuth, async (req, res) => {
  try {
    const { rows: bookRows } = await db.query(
      `SELECT id, title, author, pdf_url, page_count FROM books WHERE id = $1`,
      [req.params.id]
    );
    if (!bookRows[0]) return res.status(404).json({ error: 'Book not found' });

    const { rows: annotations } = await db.query(
      `SELECT a.*, u.name as author,
              t.id as thread_id
       FROM annotations a
       JOIN users u ON u.id = a.user_id
       LEFT JOIN threads t ON t.annotation_id = a.id
       WHERE a.book_id = $1
       ORDER BY a.page_number, a.created_at`,
      [req.params.id]
    );

    const threads = {};
    for (const a of annotations) {
      if (!a.thread_id) continue;
      const { rows: msgs } = await db.query(
        `SELECT m.id, m.body, m.parent_id, m.created_at, u.name as author
         FROM messages m
         JOIN users u ON u.id = m.user_id
         WHERE m.thread_id = $1
         ORDER BY m.created_at`,
        [a.thread_id]
      );
      threads[a.thread_id] = msgs;
    }

    const pack = {
      book: bookRows[0],
      exportedAt: new Date().toISOString(),
      format: 'reading-together-export-v1',
      annotations: annotations.map((a) => ({
        id: a.id,
        type: a.type,
        content: a.content,
        color: a.color,
        page_number: a.page_number,
        selected_text: a.selected_text,
        anchor: a.anchor,
        author: a.author,
        created_at: a.created_at,
        thread_id: a.thread_id,
        replies: a.thread_id ? threads[a.thread_id] || [] : []
      })),
      note:
        'Open the original PDF and import these annotations in a compatible reader, or use Reading Together to re-apply them. For a true annotated PDF binary, run a server-side EmbedPDF engine job (Node build of @embedpdf/engine).'
    };

    res.setHeader(
      'Content-Disposition',
      `attachment; filename="reading-together-${bookRows[0].id.slice(0, 8)}.json"`
    );
    res.json(pack);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Export failed' });
  }
});

/**
 * Annotated PDF export (placeholder that returns instructions + annotation XFDF-like data)
 * Full binary PDF mutation needs EmbedPDF engine on the server (Node native build).
 * GET /api/books/:id/export/pdf
 */
router.get('/:id/export/pdf', optionalAuth, async (req, res) => {
  try {
    const { rows: bookRows } = await db.query(
      `SELECT id, title, pdf_url FROM books WHERE id = $1`,
      [req.params.id]
    );
    if (!bookRows[0]) return res.status(404).json({ error: 'Book not found' });

    const { rows } = await db.query(
      `SELECT type, content, color, page_number, selected_text, anchor, created_at
       FROM annotations WHERE book_id = $1 ORDER BY page_number`,
      [req.params.id]
    );

    // Return structured data that a client or server job can apply
    res.json({
      bookId: bookRows[0].id,
      title: bookRows[0].title,
      sourcePdfUrl: bookRows[0].pdf_url,
      annotations: rows,
      instructions: {
        clientSide:
          'Use EmbedPDF engine in the browser: open the source PDF, apply annotations via annotation API, then documents.download().',
        serverSide:
          'Install @embedpdf/engine Node build, open the PDF, create annotations from this payload, then doc.download() and stream the bytes.'
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Export failed' });
  }
});

export default router;
