import { Router } from 'express';
import db from '../db/index.js';
import { requireAuth, optionalAuth } from '../middleware/auth.js';

const router = Router();

// List annotations for a book (with thread id + reply count)
router.get('/:id/annotations', optionalAuth, async (req, res) => {
  try {
    const { rows } = await db.query(
      `SELECT a.*,
              u.name as user_name,
              u.avatar_url,
              t.id as thread_id,
              (SELECT COUNT(*) FROM messages m WHERE m.thread_id = t.id) as reply_count
       FROM annotations a
       JOIN users u ON a.user_id = u.id
       LEFT JOIN threads t ON t.annotation_id = a.id
       WHERE a.book_id = $1
       ORDER BY a.page_number, a.created_at`,
      [req.params.id]
    );
    res.json({ annotations: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load annotations' });
  }
});

// Create annotation (+ auto thread)
router.post('/:id/annotations', requireAuth, async (req, res) => {
  try {
    const {
      type, content, color, page_number,
      selected_text, anchor
    } = req.body;

    if (!type || !page_number || !anchor) {
      return res.status(400).json({ error: 'type, page_number and anchor required' });
    }

    // An annotation and its discussion thread are saved together
    const { ann, threadId } = db.transaction(() => {
      const ann = db.query(
        `INSERT INTO annotations
           (book_id, user_id, type, content, color, page_number, selected_text, anchor)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         RETURNING *`,
        [
          req.params.id,
          req.user.id,
          type,
          content || null,
          color || '#fef08a',
          page_number,
          selected_text || null,
          JSON.stringify(anchor)
        ]
      ).rows[0];
      const thread = db.query(
        `INSERT INTO threads (annotation_id, book_id) VALUES ($1, $2) RETURNING id`,
        [ann.id, req.params.id]
      ).rows[0];
      return { ann, threadId: thread.id };
    });

    res.status(201).json({
      annotation: { ...ann, user_name: req.user.name, thread_id: threadId, reply_count: 0 }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create annotation' });
  }
});

// Delete own annotation
router.delete('/:id/annotations/:annId', requireAuth, async (req, res) => {
  try {
    const { rowCount } = await db.query(
      `DELETE FROM annotations
       WHERE id = $1 AND book_id = $2 AND user_id = $3`,
      [req.params.annId, req.params.id, req.user.id]
    );
    if (!rowCount) return res.status(404).json({ error: 'Not found or not owner' });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete' });
  }
});

// Update own annotation (moved, recolored, note text changed)
router.put('/:id/annotations/:annId', requireAuth, async (req, res) => {
  try {
    const { content, color, page_number, anchor } = req.body;
    if (!page_number || !anchor) return res.status(400).json({ error: 'page_number and anchor required' });
    const { rows } = await db.query(
      `UPDATE annotations
       SET content = $1, color = $2, page_number = $3, anchor = $4, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = $5 AND book_id = $6 AND user_id = $7
       RETURNING *`,
      [content || null, color || '#fef08a', page_number, JSON.stringify(anchor),
       req.params.annId, req.params.id, req.user.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Not found or not owner' });
    res.json({ annotation: rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update' });
  }
});

// Toggle an emoji reaction on an annotation
const EMOJIS = ['👍', '❤️', '😂', '🤔'];
router.post('/:id/annotations/:annId/reactions', requireAuth, async (req, res) => {
  try {
    const { emoji } = req.body;
    if (!EMOJIS.includes(emoji)) return res.status(400).json({ error: 'Unknown emoji' });
    const args = [req.params.annId, req.user.id, emoji];
    const removed = await db.query(
      `DELETE FROM reactions
       WHERE target_type = 'annotation' AND target_id = $1 AND user_id = $2 AND emoji = $3`,
      args
    );
    if (!removed.rowCount) {
      await db.query(
        `INSERT INTO reactions (target_type, target_id, user_id, emoji)
         SELECT 'annotation', id, $2, $3 FROM annotations WHERE id = $1 AND book_id = $4
         ON CONFLICT DO NOTHING`,
        [...args, req.params.id]
      );
    }
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to react' });
  }
});

// ---------- Discussion threads ----------

// Get thread by annotation or thread id
router.get('/:id/threads/:threadId', optionalAuth, async (req, res) => {
  try {
    const { rows: threadRows } = await db.query(
      `SELECT t.*, a.selected_text, a.page_number, a.type as annotation_type,
              a.color, a.content as annotation_content, a.user_id as annotation_author_id,
              u.name as annotation_author
       FROM threads t
       JOIN annotations a ON a.id = t.annotation_id
       JOIN users u ON u.id = a.user_id
       WHERE t.id = $1 AND t.book_id = $2`,
      [req.params.threadId, req.params.id]
    );
    if (!threadRows[0]) return res.status(404).json({ error: 'Thread not found' });

    const { rows: messages } = await db.query(
      `SELECT m.*, u.name as user_name, u.avatar_url
       FROM messages m
       JOIN users u ON m.user_id = u.id
       WHERE m.thread_id = $1
       ORDER BY m.created_at ASC`,
      [req.params.threadId]
    );

    const { rows: reactions } = await db.query(
      `SELECT emoji, COUNT(*) AS count, MAX(user_id = $2) AS mine
       FROM reactions WHERE target_type = 'annotation' AND target_id = $1 GROUP BY emoji`,
      [threadRows[0].annotation_id, req.user?.id ?? null]
    );
    res.json({ thread: threadRows[0], messages, reactions });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load thread' });
  }
});

// Reply to a thread
router.post('/:id/threads/:threadId/messages', requireAuth, async (req, res) => {
  try {
    const { body, parent_id } = req.body;
    if (!body?.trim()) return res.status(400).json({ error: 'body required' });

    // Ensure thread belongs to this book
    const thr = await db.query(
      `SELECT id FROM threads WHERE id = $1 AND book_id = $2`,
      [req.params.threadId, req.params.id]
    );
    if (!thr.rows[0]) return res.status(404).json({ error: 'Thread not found' });

    const { rows } = await db.query(
      `INSERT INTO messages (book_id, user_id, body, thread_id, parent_id)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [req.params.id, req.user.id, body.trim(), req.params.threadId, parent_id || null]
    );

    res.status(201).json({
      message: {
        ...rows[0],
        user_name: req.user.name
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to post reply' });
  }
});

// List all discussion threads for a book (sidebar overview)
router.get('/:id/discussions', optionalAuth, async (req, res) => {
  try {
    const { rows } = await db.query(
      `SELECT t.id as thread_id,
              a.id as annotation_id,
              a.page_number,
              a.type,
              a.color,
              a.selected_text,
              a.content,
              a.created_at,
              u.name as author_name,
              (SELECT COUNT(*) FROM messages m WHERE m.thread_id = t.id) as reply_count,
              (SELECT MAX(m.created_at) FROM messages m WHERE m.thread_id = t.id) as last_reply_at
       FROM threads t
       JOIN annotations a ON a.id = t.annotation_id
       JOIN users u ON u.id = a.user_id
       WHERE t.book_id = $1 AND a.type <> 'bookmark'
       ORDER BY COALESCE(
         (SELECT MAX(m.created_at) FROM messages m WHERE m.thread_id = t.id),
         a.created_at
       ) DESC`,
      [req.params.id]
    );
    res.json({ discussions: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load discussions' });
  }
});

export default router;
