import { describe, expect, it } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { replaceUserRows } from '../server/sync.mjs';

function createTestDb() {
  const db = new DatabaseSync(':memory:');
  db.exec(`
    CREATE TABLE courses (
      id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      PRIMARY KEY (user_id, id)
    );
  `);
  return db;
}

describe('replaceUserRows (sync transaction)', () => {
  it('replaces rows for the target user, deduplicates by id, and isolates other users', () => {
    const db = createTestDb();
    db.prepare('INSERT INTO courses (id, user_id, name) VALUES (?, ?, ?)').run(
      'c_old',
      'user_1',
      'Old Course'
    );
    db.prepare('INSERT INTO courses (id, user_id, name) VALUES (?, ?, ?)').run(
      'c_other',
      'user_2',
      'Other User Course'
    );

    const stmt = db.prepare('INSERT INTO courses (id, user_id, name) VALUES (?, ?, ?)');
    replaceUserRows(
      db,
      'courses',
      'user_1',
      [
        { id: 'c_1', name: 'Math' },
        { id: 'c_1', name: 'Math Duplicate' },
        { id: 'c_2', name: 'Physics' },
      ],
      (item) => {
        stmt.run(item.id, 'user_1', item.name);
      }
    );

    const user1Rows = db
      .prepare('SELECT id, name FROM courses WHERE user_id = ? ORDER BY id')
      .all('user_1');
    expect(user1Rows).toEqual([
      { id: 'c_1', name: 'Math' },
      { id: 'c_2', name: 'Physics' },
    ]);

    const user2Rows = db
      .prepare('SELECT id, name FROM courses WHERE user_id = ?')
      .all('user_2');
    expect(user2Rows).toEqual([{ id: 'c_other', name: 'Other User Course' }]);
  });

  it('rejects items missing an id with statusCode 400 and preserves existing rows', () => {
    const db = createTestDb();
    db.prepare('INSERT INTO courses (id, user_id, name) VALUES (?, ?, ?)').run(
      'c_keep',
      'user_1',
      'Keep Me'
    );

    expect(() =>
      replaceUserRows(db, 'courses', 'user_1', [{ name: 'No ID' }], () => {})
    ).toThrowError(expect.objectContaining({ statusCode: 400 }));

    const rows = db.prepare('SELECT id FROM courses WHERE user_id = ?').all('user_1');
    expect(rows).toEqual([{ id: 'c_keep' }]);
  });

  it('rolls back the entire transaction if an insert fails mid-way', () => {
    const db = createTestDb();
    db.prepare('INSERT INTO courses (id, user_id, name) VALUES (?, ?, ?)').run(
      'c_keep',
      'user_1',
      'Keep Me'
    );

    const stmt = db.prepare('INSERT INTO courses (id, user_id, name) VALUES (?, ?, ?)');
    expect(() =>
      replaceUserRows(
        db,
        'courses',
        'user_1',
        [
          { id: 'c_ok', name: 'Valid' },
          { id: 'c_bad', name: null },
        ],
        (item) => {
          stmt.run(item.id, 'user_1', item.name);
        }
      )
    ).toThrow();

    const rows = db.prepare('SELECT id, name FROM courses WHERE user_id = ?').all('user_1');
    expect(rows).toEqual([{ id: 'c_keep', name: 'Keep Me' }]);
  });
});
