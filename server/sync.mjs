/**
 * Atomically replace all sync rows for a given user inside a SQLite transaction.
 * Deduplicates items by `id` and validates item shape before mutating the table.
 */
export function replaceUserRows(db, table, userId, items, insertFn) {
  const seen = new Set();
  const deduped = [];
  for (const item of items) {
    if (!item || typeof item !== 'object') {
      const err = new Error('INVALID_SYNC_ITEM');
      err.statusCode = 400;
      throw err;
    }
    const id = String(item.id || '').trim();
    if (!id) {
      const err = new Error('MISSING_SYNC_ID');
      err.statusCode = 400;
      throw err;
    }
    if (seen.has(id)) continue;
    seen.add(id);
    deduped.push({ ...item, id });
  }

  db.exec('BEGIN');
  try {
    db.prepare(`DELETE FROM ${table} WHERE user_id = ?`).run(userId);
    for (const item of deduped) {
      insertFn(item);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
