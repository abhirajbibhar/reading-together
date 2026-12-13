import db from '../db/index.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Private books are visible only to their owner and existing members. */
export async function requireBookAccess(req, res, next) {
  const { id } = req.params;
  if (!UUID_RE.test(id)) return res.status(404).json({ error: 'Book not found' });
  try {
    const { rowCount } = await db.query(
      `SELECT 1 FROM books b
       WHERE b.id = $1 AND (
         b.is_public = true
         OR b.owner_id = $2
         OR EXISTS (SELECT 1 FROM book_memberships m WHERE m.book_id = b.id AND m.user_id = $2)
       )`,
      [id, req.user?.id ?? null]
    );
    if (!rowCount) return res.status(404).json({ error: 'Book not found' });
    next();
  } catch (err) {
    next(err);
  }
}
