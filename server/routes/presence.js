import { Router } from 'express';
import db from '../db/index.js';
import { requireAuth, optionalAuth } from '../middleware/auth.js';

const router = Router();

// In-memory presence for fast updates (Passenger-friendly)
// Key: bookId → Map(userId → { name, page, progress, lastSeen })
const presenceStore = new Map();

export const forgetPresence = (bookId) => presenceStore.delete(bookId);

function getBookPresence(bookId) {
  if (!presenceStore.has(bookId)) {
    presenceStore.set(bookId, new Map());
  }
  return presenceStore.get(bookId);
}

// Heartbeat / update presence
router.post('/:id/presence', requireAuth, async (req, res) => {
  try {
    const { page, progress } = req.body;
    const bookId = req.params.id;
    const store = getBookPresence(bookId);

    store.set(req.user.id, {
      id: req.user.id,
      name: req.user.name,
      page: page || 1,
      progress: progress || 0,
      lastSeen: Date.now()
    });

    // Also persist last_seen
    await db.query(
      `INSERT INTO book_memberships (book_id, user_id, last_page, progress, last_seen)
       VALUES ($1,$2,$3,$4,strftime('%Y-%m-%dT%H:%M:%fZ','now'))
       ON CONFLICT (book_id, user_id)
       DO UPDATE SET last_page = $3, progress = $4, last_seen = strftime('%Y-%m-%dT%H:%M:%fZ','now')`,
      [bookId, req.user.id, page || 1, progress || 0]
    );

    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Presence update failed' });
  }
});

// Get current presence (polling endpoint)
router.get('/:id/presence', optionalAuth, (req, res) => {
  const bookId = req.params.id;
  const store = getBookPresence(bookId);
  const now = Date.now();
  const readers = [];

  for (const [uid, data] of store.entries()) {
    if (now - data.lastSeen < 45000) { // 45s timeout
      readers.push(data);
    } else {
      store.delete(uid);
    }
  }

  res.json({ readers });
});

// Server-Sent Events stream for live presence
const MAX_STREAMS = 10;
let openStreams = 0;
router.get('/:id/presence/stream', optionalAuth, (req, res) => {
  if (openStreams >= MAX_STREAMS) {
    return res.status(503).json({ error: 'Too many live connections, use polling' });
  }
  openStreams++;
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const bookId = req.params.id;
  const send = () => {
    const store = getBookPresence(bookId);
    const now = Date.now();
    const readers = [];
    for (const [uid, data] of store.entries()) {
      if (now - data.lastSeen < 45000) readers.push(data);
      else store.delete(uid);
    }
    res.write(`data: ${JSON.stringify({ readers })}\n\n`);
  };

  send();
  const interval = setInterval(send, 3000);

  req.on('close', () => {
    openStreams--;
    clearInterval(interval);
  });
});

export default router;
