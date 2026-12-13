import { Router } from 'express';
import db from '../db/index.js';
import { requireAuth, optionalAuth } from '../middleware/auth.js';

const router = Router();

// Get chat messages: the whole room, or one page plus book-wide ones with ?page=N
router.get('/:id/messages', optionalAuth, async (req, res) => {
  try {
    const page = req.query.page ? parseInt(req.query.page, 10) : null;
    let query = `
      SELECT m.*, u.name as user_name, u.avatar_url
      FROM messages m
      JOIN users u ON m.user_id = u.id
      WHERE m.book_id = $1 AND m.thread_id IS NULL
    `;
    const params = [req.params.id];
    if (page !== null) {
      query += ` AND (m.page_number = $2 OR m.page_number IS NULL)`;
      params.push(page);
    }
    query += ` ORDER BY m.created_at DESC LIMIT 100`;

    const { rows } = await db.query(query, params);
    res.json({ messages: rows.reverse() });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load messages' });
  }
});

// Send message (thread replies go through /:id/threads/:threadId/messages)
router.post('/:id/messages', requireAuth, async (req, res) => {
  try {
    const { body, page_number } = req.body;
    if (!body?.trim()) return res.status(400).json({ error: 'body required' });
    const page = Number.isInteger(page_number) && page_number > 0 ? page_number : null;

    const { rows } = await db.query(
      `INSERT INTO messages (book_id, user_id, body, page_number)
       VALUES ($1,$2,$3,$4)
       RETURNING *`,
      [req.params.id, req.user.id, body.trim(), page]
    );
    res.status(201).json({ message: { ...rows[0], user_name: req.user.name } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to send message' });
  }
});

export default router;
