import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __filename = fileURLToPath(import.meta.url);
const ROOT_DIR = path.resolve(path.dirname(__filename), '..');
const dbPath = path.resolve(ROOT_DIR, process.env.DB_PATH || './data/planerjo.db');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = new DatabaseSync(dbPath);

const SYNC_TABLE_SCHEMAS = {
  courses: `
    id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    name TEXT NOT NULL,
    professor TEXT,
    location TEXT,
    units INTEGER,
    color TEXT NOT NULL,
    absences INTEGER DEFAULT 0,
    max_absences INTEGER DEFAULT 3,
    target_grade REAL,
    notes TEXT,
    link TEXT,
    PRIMARY KEY (user_id, id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  `,
  timetable_blocks: `
    id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    day TEXT NOT NULL,
    start_minutes INTEGER NOT NULL,
    end_minutes INTEGER NOT NULL,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    course_id TEXT,
    task_id TEXT,
    location TEXT,
    notes TEXT,
    reminder_enabled INTEGER NOT NULL DEFAULT 1,
    is_recurring_weekly INTEGER NOT NULL DEFAULT 1,
    PRIMARY KEY (user_id, id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  `,
  tasks: `
    id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    course_id TEXT,
    priority TEXT NOT NULL,
    due_date TEXT NOT NULL,
    due_time TEXT,
    reminder_enabled INTEGER NOT NULL DEFAULT 0,
    reminder_minutes_before INTEGER NOT NULL DEFAULT 10,
    reminder_fired INTEGER NOT NULL DEFAULT 0,
    recurrence TEXT DEFAULT 'none',
    subtasks_json TEXT,
    completed INTEGER NOT NULL DEFAULT 0,
    completed_at TEXT,
    created_at TEXT NOT NULL,
    PRIMARY KEY (user_id, id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  `,
  exams: `
    id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    title TEXT NOT NULL,
    course_id TEXT,
    exam_date TEXT NOT NULL,
    exam_time TEXT,
    location TEXT,
    PRIMARY KEY (user_id, id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  `,
  study_sessions: `
    id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    duration_minutes INTEGER NOT NULL,
    course_id TEXT,
    task_id TEXT,
    completed_at TEXT NOT NULL,
    PRIMARY KEY (user_id, id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  `,
};

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    phone TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    student_id TEXT,
    university TEXT NOT NULL,
    major TEXT NOT NULL,
    degree TEXT NOT NULL,
    semester INTEGER NOT NULL DEFAULT 1,
    avatar_color TEXT NOT NULL DEFAULT 'indigo',
    gender TEXT,
    bio TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS admins (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'admin',
    permissions_json TEXT NOT NULL DEFAULT '[]',
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS announcements (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'info',
    is_active INTEGER NOT NULL DEFAULT 1,
    created_by TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    admin_name TEXT NOT NULL,
    action TEXT NOT NULL,
    target TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS push_subscriptions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    endpoint TEXT NOT NULL UNIQUE,
    p256dh TEXT NOT NULL,
    auth TEXT NOT NULL,
    user_agent TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS push_sent_log (
    user_id TEXT NOT NULL,
    alert_key TEXT NOT NULL,
    sent_at TEXT NOT NULL,
    PRIMARY KEY (user_id, alert_key),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

// Create sync tables if missing, and migrate legacy single-column `id` PK to `(user_id, id)`.
for (const [tableName, columnsSql] of Object.entries(SYNC_TABLE_SCHEMAS)) {
  db.exec(`CREATE TABLE IF NOT EXISTS ${tableName} (${columnsSql});`);
  const cols = db.prepare(`PRAGMA table_info(${tableName})`).all();
  const pkCols = cols.filter((c) => c.pk > 0);
  if (pkCols.length === 1 && pkCols[0].name === 'id') {
    db.exec('BEGIN');
    try {
      db.exec(`
        CREATE TABLE ${tableName}_new (${columnsSql});
        INSERT INTO ${tableName}_new SELECT * FROM ${tableName};
        DROP TABLE ${tableName};
        ALTER TABLE ${tableName}_new RENAME TO ${tableName};
      `);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }
}

// Safe column migrations for existing databases
const userCols = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
if (!userCols.includes('gender')) {
  db.exec('ALTER TABLE users ADD COLUMN gender TEXT');
}
if (!userCols.includes('oauth_provider')) {
  db.exec('ALTER TABLE users ADD COLUMN oauth_provider TEXT');
}
if (!userCols.includes('oauth_id')) {
  db.exec('ALTER TABLE users ADD COLUMN oauth_id TEXT');
}
db.exec(`
  CREATE UNIQUE INDEX IF NOT EXISTS idx_users_oauth
  ON users (oauth_provider, oauth_id)
  WHERE oauth_provider IS NOT NULL AND oauth_id IS NOT NULL;
`);
const blockCols = db.prepare('PRAGMA table_info(timetable_blocks)').all().map((c) => c.name);
if (!blockCols.includes('reminder_enabled')) {
  db.exec('ALTER TABLE timetable_blocks ADD COLUMN reminder_enabled INTEGER NOT NULL DEFAULT 1');
}
if (!blockCols.includes('is_recurring_weekly')) {
  db.exec('ALTER TABLE timetable_blocks ADD COLUMN is_recurring_weekly INTEGER NOT NULL DEFAULT 1');
}

export function mapUserRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
    email: row.email,
    phone: row.phone,
    studentId: row.student_id || undefined,
    university: row.university,
    major: row.major,
    degree: row.degree,
    semester: row.semester,
    avatarColor: row.avatar_color,
    gender: row.gender || undefined,
    bio: row.bio || undefined,
    oauthProvider: row.oauth_provider || undefined,
    isGuest: false,
    createdAt: row.created_at,
  };
}
