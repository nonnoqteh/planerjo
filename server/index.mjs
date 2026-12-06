import './env.mjs';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db, mapUserRow } from './db.mjs';
import {
  getVapidPublicKey,
  hasUserSubscription,
  removeSubscription,
  saveSubscription,
  sendTestPush,
  startPushScheduler,
} from './push.mjs';

const app = express();
app.set('trust proxy', 1);
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';
const rawJwtSecret = (process.env.JWT_SECRET || '').trim();
const rawAdminPassword = (process.env.ADMIN_PASSWORD || '').trim();

if (isProduction && (!rawJwtSecret || !rawAdminPassword)) {
  console.error(
    'FATAL: JWT_SECRET and ADMIN_PASSWORD environment variables must be set in production.'
  );
  process.exit(1);
}

const JWT_SECRET = rawJwtSecret || 'planerjo-dev-secret-change-in-production';
const ADMIN_USERNAME = (process.env.ADMIN_USERNAME || 'root').trim().toLowerCase();
const ADMIN_PASSWORD = rawAdminPassword || 'dev-admin-password-change-me';
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';
const CAPACITOR_ORIGINS = ['capacitor://localhost', 'https://localhost', 'http://localhost'];

app.use(
  cors({
    origin:
      CORS_ORIGIN === '*'
        ? true
        : (origin, cb) => {
            if (!origin) return cb(null, true);
            const allowed = CORS_ORIGIN.split(',').map((s) => s.trim());
            if (allowed.includes(origin) || CAPACITOR_ORIGINS.includes(origin)) {
              return cb(null, true);
            }
            return cb(new Error('Not allowed by CORS'));
          },
  })
);
app.use(express.json({ limit: '10mb' }));

function signToken(userId) {
  return jwt.sign({ sub: userId }, JWT_SECRET, { expiresIn: '30d' });
}

function authMiddleware(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: 'احراز هویت انجام نشده است.' });
  }
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.userId = decoded.sub;
    return next();
  } catch {
    return res.status(401).json({ error: 'نشست شما منقضی شده است. لطفاً دوباره وارد شوید.' });
  }
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'planerjo-api', time: new Date().toISOString() });
});

// ================= AUTH =================

app.post('/api/auth/signup', async (req, res) => {
  try {
    const {
      firstName,
      lastName,
      email,
      phone,
      password,
      studentId,
      university,
      major,
      degree,
      semester,
      avatarColor,
      gender,
    } = req.body || {};

    if (!firstName?.trim() || !lastName?.trim() || !email?.trim() || !phone?.trim() || !password) {
      return res.status(400).json({ error: 'تمام فیلدهای ضروری را تکمیل کنید.' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: 'رمز عبور باید حداقل ۶ کاراکتر باشد.' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const normalizedPhone = String(phone).trim();

    const existing = db
      .prepare('SELECT id FROM users WHERE lower(email) = ? OR phone = ?')
      .get(normalizedEmail, normalizedPhone);

    if (existing) {
      return res.status(409).json({
        error: 'کاربری با این ایمیل یا شماره موبایل قبلاً ثبت‌نام کرده است.',
      });
    }

    const id = `stu_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const passwordHash = await bcrypt.hash(String(password), 10);
    const createdAt = new Date().toISOString();

    const cleanGender = gender === 'male' || gender === 'female' ? gender : null;

    db.prepare(
      `INSERT INTO users (
        id, first_name, last_name, email, phone, password_hash,
        student_id, university, major, degree, semester, avatar_color, gender, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      String(firstName).trim(),
      String(lastName).trim(),
      normalizedEmail,
      normalizedPhone,
      passwordHash,
      studentId ? String(studentId).trim() : null,
      String(university || 'دانشگاه').trim(),
      String(major || 'نامشخص').trim(),
      String(degree || 'کارشناسی'),
      Number(semester || 1),
      String(avatarColor || 'indigo'),
      cleanGender,
      createdAt
    );

    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    const token = signToken(id);
    return res.status(201).json({ token, user: mapUserRow(row) });
  } catch (err) {
    console.error('signup error:', err);
    return res.status(500).json({ error: 'خطای سرور در ثبت‌نام.' });
  }
});

app.post('/api/auth/signin', async (req, res) => {
  try {
    const { identifier, password } = req.body || {};
    if (!identifier?.trim() || !password) {
      return res.status(400).json({ error: 'ایمیل یا موبایل و رمز عبور الزامی است.' });
    }

    const clean = String(identifier).trim();
    const row = db
      .prepare('SELECT * FROM users WHERE lower(email) = ? OR phone = ?')
      .get(clean.toLowerCase(), clean);

    if (!row) {
      return res.status(401).json({ error: 'حساب کاربری با این مشخصات یافت نشد.' });
    }

    const valid = await bcrypt.compare(String(password), row.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'رمز عبور وارد شده نادرست است.' });
    }

    const token = signToken(row.id);
    return res.json({ token, user: mapUserRow(row) });
  } catch (err) {
    console.error('signin error:', err);
    return res.status(500).json({ error: 'خطای سرور در ورود.' });
  }
});

app.get('/api/auth/me', authMiddleware, (req, res) => {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId);
  if (!row) {
    return res.status(404).json({ error: 'کاربر یافت نشد.' });
  }
  return res.json({ user: mapUserRow(row) });
});

app.put('/api/auth/profile', authMiddleware, (req, res) => {
  try {
    const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId);
    if (!existing) {
      return res.status(404).json({ error: 'کاربر یافت نشد.' });
    }

    const {
      firstName,
      lastName,
      phone,
      studentId,
      university,
      major,
      degree,
      semester,
      avatarColor,
      gender,
      bio,
    } = req.body || {};

    const cleanFirstName =
      firstName !== undefined ? String(firstName).trim() : existing.first_name;
    const cleanLastName =
      lastName !== undefined ? String(lastName).trim() : existing.last_name;
    const cleanPhone = phone !== undefined ? String(phone).trim() : existing.phone;

    if (!cleanFirstName || !cleanLastName) {
      return res.status(400).json({ error: 'نام و نام خانوادگی الزامی است.' });
    }
    if (!cleanPhone) {
      return res.status(400).json({ error: 'شماره موبایل الزامی است.' });
    }

    const dup = db
      .prepare('SELECT id FROM users WHERE phone = ? AND id != ?')
      .get(cleanPhone, req.userId);
    if (dup) {
      return res.status(409).json({
        error: 'این شماره موبایل برای حساب دیگری ثبت شده است.',
      });
    }

    const nextGender =
      gender !== undefined
        ? gender === 'male' || gender === 'female'
          ? gender
          : null
        : existing.gender;

    db.prepare(
      `UPDATE users SET
        first_name = ?, last_name = ?, phone = ?, student_id = ?,
        university = ?, major = ?, degree = ?, semester = ?,
        avatar_color = ?, gender = ?, bio = ?
      WHERE id = ?`
    ).run(
      cleanFirstName,
      cleanLastName,
      cleanPhone,
      studentId !== undefined ? (studentId ? String(studentId).trim() : null) : existing.student_id,
      university !== undefined ? String(university).trim() : existing.university,
      major !== undefined ? String(major).trim() : existing.major,
      degree !== undefined ? String(degree || 'کارشناسی') : existing.degree,
      semester !== undefined ? Number(semester || 1) : existing.semester,
      avatarColor !== undefined ? String(avatarColor || 'indigo') : existing.avatar_color,
      nextGender,
      bio !== undefined ? (bio ? String(bio).trim() : null) : existing.bio,
      req.userId
    );

    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId);
    return res.json({ user: mapUserRow(row) });
  } catch (err) {
    console.error('profile update error:', err);
    return res.status(500).json({ error: 'خطا در بروزرسانی پروفایل.' });
  }
});

app.put('/api/auth/password', authMiddleware, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword || String(newPassword).length < 6) {
      return res.status(400).json({ error: 'رمز عبور جدید باید حداقل ۶ کاراکتر باشد.' });
    }

    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId);
    if (!row) return res.status(404).json({ error: 'کاربر یافت نشد.' });

    const ok = await bcrypt.compare(String(currentPassword), row.password_hash);
    if (!ok) {
      return res.status(400).json({ error: 'رمز عبور فعلی اشتباه است.' });
    }

    const nextHash = await bcrypt.hash(String(newPassword), 10);
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(nextHash, req.userId);
    return res.json({ ok: true });
  } catch (err) {
    console.error('password error:', err);
    return res.status(500).json({ error: 'خطا در تغییر رمز عبور.' });
  }
});

// ================= SYNC =================

function parseSubtasksJson(raw) {
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

app.get('/api/sync', authMiddleware, (req, res) => {
  const userId = req.userId;

  const courses = db
    .prepare('SELECT * FROM courses WHERE user_id = ?')
    .all(userId)
    .map((r) => ({
      id: r.id,
      name: r.name,
      professor: r.professor || undefined,
      location: r.location || undefined,
      units: r.units ?? undefined,
      color: r.color,
      absences: r.absences ?? 0,
      maxAbsences: r.max_absences ?? 3,
      targetGrade: r.target_grade ?? undefined,
      notes: r.notes || undefined,
      link: r.link || undefined,
    }));

  const blocks = db
    .prepare('SELECT * FROM timetable_blocks WHERE user_id = ?')
    .all(userId)
    .map((r) => ({
      id: r.id,
      day: r.day,
      startMinutes: r.start_minutes,
      endMinutes: r.end_minutes,
      title: r.title,
      category: r.category,
      courseId: r.course_id || undefined,
      taskId: r.task_id || undefined,
      location: r.location || undefined,
      notes: r.notes || undefined,
      reminderEnabled: r.reminder_enabled !== 0,
    }));

  const tasks = db
    .prepare('SELECT * FROM tasks WHERE user_id = ?')
    .all(userId)
    .map((r) => ({
      id: r.id,
      title: r.title,
      description: r.description || undefined,
      courseId: r.course_id || undefined,
      priority: r.priority,
      dueDate: r.due_date,
      dueTime: r.due_time || undefined,
      reminderEnabled: Boolean(r.reminder_enabled),
      reminderMinutesBefore: r.reminder_minutes_before,
      reminderFired: Boolean(r.reminder_fired),
      recurrence: r.recurrence || 'none',
      subtasks: parseSubtasksJson(r.subtasks_json),
      completed: Boolean(r.completed),
      completedAt: r.completed_at || undefined,
      createdAt: r.created_at,
    }));

  const exams = db
    .prepare('SELECT * FROM exams WHERE user_id = ?')
    .all(userId)
    .map((r) => ({
      id: r.id,
      title: r.title,
      courseId: r.course_id || undefined,
      examDate: r.exam_date,
      examTime: r.exam_time || undefined,
      location: r.location || undefined,
    }));

  const sessions = db
    .prepare('SELECT * FROM study_sessions WHERE user_id = ?')
    .all(userId)
    .map((r) => ({
      id: r.id,
      durationMinutes: r.duration_minutes,
      courseId: r.course_id || undefined,
      taskId: r.task_id || undefined,
      completedAt: r.completed_at,
    }));

  res.json({ courses, blocks, tasks, exams, sessions });
});

function replaceUserRows(table, userId, items, insertFn) {
  db.exec('BEGIN');
  try {
    db.prepare(`DELETE FROM ${table} WHERE user_id = ?`).run(userId);
    for (const item of items) {
      insertFn(item);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

function handleSyncPut(req, res, fn) {
  if (!Array.isArray(req.body?.items)) {
    return res.status(400).json({ error: 'فرمت داده‌های همگام‌سازی نامعتبر است.' });
  }
  try {
    fn(req.body.items);
    return res.json({ ok: true });
  } catch (err) {
    console.error('sync error:', err);
    return res.status(500).json({ error: 'خطا در همگام‌سازی داده‌ها.' });
  }
}

app.put('/api/sync/courses', authMiddleware, (req, res) =>
  handleSyncPut(req, res, (items) => {
    const stmt = db.prepare(
      `INSERT INTO courses (
        id, user_id, name, professor, location, units, color,
        absences, max_absences, target_grade, notes, link
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    replaceUserRows('courses', req.userId, items, (c) => {
      stmt.run(
        c.id,
        req.userId,
        c.name,
        c.professor ?? null,
        c.location ?? null,
        c.units ?? null,
        c.color,
        c.absences ?? 0,
        c.maxAbsences ?? 3,
        c.targetGrade ?? null,
        c.notes ?? null,
        c.link ?? null
      );
    });
  })
);

app.put('/api/sync/blocks', authMiddleware, (req, res) =>
  handleSyncPut(req, res, (items) => {
    const stmt = db.prepare(
      `INSERT INTO timetable_blocks (
        id, user_id, day, start_minutes, end_minutes, title,
        category, course_id, task_id, location, notes, reminder_enabled
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    replaceUserRows('timetable_blocks', req.userId, items, (b) => {
      stmt.run(
        b.id,
        req.userId,
        b.day,
        b.startMinutes,
        b.endMinutes,
        b.title,
        b.category,
        b.courseId ?? null,
        b.taskId ?? null,
        b.location ?? null,
        b.notes ?? null,
        b.reminderEnabled === false ? 0 : 1
      );
    });
  })
);

app.put('/api/sync/tasks', authMiddleware, (req, res) =>
  handleSyncPut(req, res, (items) => {
    const stmt = db.prepare(
      `INSERT INTO tasks (
        id, user_id, title, description, course_id, priority, due_date, due_time,
        reminder_enabled, reminder_minutes_before, reminder_fired, recurrence,
        subtasks_json, completed, completed_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    replaceUserRows('tasks', req.userId, items, (t) => {
      stmt.run(
        t.id,
        req.userId,
        t.title,
        t.description ?? null,
        t.courseId ?? null,
        t.priority,
        t.dueDate,
        t.dueTime ?? null,
        t.reminderEnabled ? 1 : 0,
        t.reminderMinutesBefore ?? 10,
        t.reminderFired ? 1 : 0,
        t.recurrence ?? 'none',
        t.subtasks ? JSON.stringify(t.subtasks) : null,
        t.completed ? 1 : 0,
        t.completedAt ?? null,
        t.createdAt
      );
    });
  })
);

app.put('/api/sync/exams', authMiddleware, (req, res) =>
  handleSyncPut(req, res, (items) => {
    const stmt = db.prepare(
      `INSERT INTO exams (
        id, user_id, title, course_id, exam_date, exam_time, location
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    replaceUserRows('exams', req.userId, items, (e) => {
      stmt.run(
        e.id,
        req.userId,
        e.title,
        e.courseId ?? null,
        e.examDate,
        e.examTime ?? null,
        e.location ?? null
      );
    });
  })
);

app.put('/api/sync/sessions', authMiddleware, (req, res) =>
  handleSyncPut(req, res, (items) => {
    const stmt = db.prepare(
      `INSERT INTO study_sessions (
        id, user_id, duration_minutes, course_id, task_id, completed_at
      ) VALUES (?, ?, ?, ?, ?, ?)`
    );
    replaceUserRows('study_sessions', req.userId, items, (s) => {
      stmt.run(
        s.id,
        req.userId,
        s.durationMinutes,
        s.courseId ?? null,
        s.taskId ?? null,
        s.completedAt
      );
    });
  })
);

// ================= PUBLIC ANNOUNCEMENTS =================

app.get('/api/announcements', (_req, res) => {
  const rows = db
    .prepare(
      'SELECT id, title, message, type, created_at FROM announcements WHERE is_active = 1 ORDER BY created_at DESC LIMIT 5'
    )
    .all();
  return res.json({
    announcements: rows.map((r) => ({
      id: r.id,
      title: r.title,
      message: r.message,
      type: r.type,
      createdAt: r.created_at,
    })),
  });
});

// ================= ADMIN PANEL RBAC API =================

const ALL_ADMIN_PERMISSIONS = [
  'view_stats',
  'view_users',
  'manage_users',
  'delete_users',
  'manage_announcements',
  'view_logs',
];

function logAdminAction(adminName, action, target = null) {
  try {
    db.prepare(
      'INSERT INTO audit_logs (id, admin_name, action, target, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(
      `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      adminName,
      action,
      target,
      new Date().toISOString()
    );
  } catch {
    // Ignore logging failures
  }
}

function adminMiddleware(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: 'احراز هویت مدیر انجام نشده است.' });
  }
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (decoded?.role === 'super_admin') {
      req.admin = {
        id: 'super_admin',
        name: 'ادمین اصلی',
        username: ADMIN_USERNAME,
        role: 'super_admin',
        permissions: ALL_ADMIN_PERMISSIONS,
      };
      return next();
    }

    if (decoded?.role === 'admin' && decoded?.adminId) {
      const row = db
        .prepare('SELECT * FROM admins WHERE id = ?')
        .get(decoded.adminId);
      if (!row || !row.is_active) {
        return res.status(403).json({ error: 'حساب مدیریت شما غیرفعال یا برکنار شده است.' });
      }
      req.admin = {
        id: row.id,
        name: row.name,
        username: row.username,
        role: 'admin',
        permissions: JSON.parse(row.permissions_json || '[]'),
      };
      return next();
    }

    return res.status(403).json({ error: 'دسترسی غیرمجاز.' });
  } catch {
    return res.status(401).json({ error: 'نشست مدیر منقضی شده است.' });
  }
}

function requirePermission(perm) {
  return (req, res, next) => {
    if (
      req.admin?.role === 'super_admin' ||
      req.admin?.permissions?.includes(perm)
    ) {
      return next();
    }
    return res.status(403).json({ error: 'شما مجوز دسترسی به این بخش را ندارید.' });
  };
}

function requireSuperAdmin(req, res, next) {
  if (req.admin?.role === 'super_admin') {
    return next();
  }
  return res.status(403).json({ error: 'این بخش فقط مخصوص ادمین اصلی است.' });
}

app.post('/api/admin/login', async (req, res) => {
  try {
    const { username, password } = req.body || {};
    const cleanUser = String(username || '').trim().toLowerCase();

    if (!cleanUser || !password) {
      return res.status(400).json({ error: 'نام کاربری و رمز عبور الزامی است.' });
    }

    // Super Admin login
    if (cleanUser === ADMIN_USERNAME) {
      if (String(password) !== ADMIN_PASSWORD) {
        return res.status(401).json({ error: 'نام کاربری یا رمز عبور ادمین اصلی اشتباه است.' });
      }
      const adminInfo = {
        id: 'super_admin',
        name: 'ادمین اصلی',
        username: ADMIN_USERNAME,
        role: 'super_admin',
        permissions: ALL_ADMIN_PERMISSIONS,
      };
      const token = jwt.sign({ role: 'super_admin' }, JWT_SECRET, { expiresIn: '12h' });
      logAdminAction('ادمین اصلی', 'ورود به پنل مدیریت');
      return res.json({ token, admin: adminInfo });
    }

    // Sub-admin login
    const row = db
      .prepare('SELECT * FROM admins WHERE lower(username) = ?')
      .get(cleanUser);
    if (!row) {
      return res.status(401).json({ error: 'نام کاربری یا رمز عبور اشتباه است.' });
    }
    if (!row.is_active) {
      return res.status(403).json({ error: 'این حساب مدیریت غیرفعال شده است.' });
    }
    const ok = await bcrypt.compare(String(password), row.password_hash);
    if (!ok) {
      return res.status(401).json({ error: 'نام کاربری یا رمز عبور اشتباه است.' });
    }

    const adminInfo = {
      id: row.id,
      name: row.name,
      username: row.username,
      role: 'admin',
      permissions: JSON.parse(row.permissions_json || '[]'),
    };
    const token = jwt.sign({ role: 'admin', adminId: row.id }, JWT_SECRET, {
      expiresIn: '12h',
    });
    logAdminAction(row.name, 'ورود به پنل مدیریت');
    return res.json({ token, admin: adminInfo });
  } catch (err) {
    console.error('admin login error:', err);
    return res.status(500).json({ error: 'خطای سرور در ورود مدیر.' });
  }
});

app.get('/api/admin/me', adminMiddleware, (req, res) => {
  return res.json({ admin: req.admin });
});

app.get('/api/admin/overview', adminMiddleware, requirePermission('view_stats'), (_req, res) => {
  const usersCount = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
  const coursesCount = db.prepare('SELECT COUNT(*) AS c FROM courses').get().c;
  const blocksCount = db.prepare('SELECT COUNT(*) AS c FROM timetable_blocks').get().c;
  const tasksTotal = db.prepare('SELECT COUNT(*) AS c FROM tasks').get().c;
  const tasksCompleted = db
    .prepare('SELECT COUNT(*) AS c FROM tasks WHERE completed = 1')
    .get().c;
  const examsCount = db.prepare('SELECT COUNT(*) AS c FROM exams').get().c;
  const sessionsCount = db.prepare('SELECT COUNT(*) AS c FROM study_sessions').get().c;

  const topUniversities = db
    .prepare(
      `SELECT university AS name, COUNT(*) AS count
       FROM users GROUP BY university ORDER BY count DESC LIMIT 5`
    )
    .all();

  const topMajors = db
    .prepare(
      `SELECT major AS name, COUNT(*) AS count
       FROM users GROUP BY major ORDER BY count DESC LIMIT 5`
    )
    .all();

  return res.json({
    stats: {
      usersCount,
      coursesCount,
      blocksCount,
      tasksTotal,
      tasksCompleted,
      examsCount,
      sessionsCount,
    },
    topUniversities,
    topMajors,
  });
});

app.get('/api/admin/users', adminMiddleware, requirePermission('view_users'), (_req, res) => {
  const rows = db
    .prepare(
      `SELECT
        u.*,
        (SELECT COUNT(*) FROM courses c WHERE c.user_id = u.id) AS courses_count,
        (SELECT COUNT(*) FROM timetable_blocks b WHERE b.user_id = u.id) AS blocks_count,
        (SELECT COUNT(*) FROM tasks t WHERE t.user_id = u.id) AS tasks_count,
        (SELECT COUNT(*) FROM exams e WHERE e.user_id = u.id) AS exams_count
       FROM users u
       ORDER BY u.created_at DESC`
    )
    .all();

  const users = rows.map((r) => ({
    ...mapUserRow(r),
    coursesCount: r.courses_count,
    blocksCount: r.blocks_count,
    tasksCount: r.tasks_count,
    examsCount: r.exams_count,
  }));

  return res.json({ users });
});

app.get('/api/admin/users/:id/details', adminMiddleware, requirePermission('view_users'), (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!user) return res.status(404).json({ error: 'کاربر یافت نشد.' });

  const courses = db.prepare('SELECT id, name, professor, units, absences, max_absences, target_grade FROM courses WHERE user_id = ?').all(req.params.id);
  const tasks = db.prepare('SELECT id, title, priority, due_date, completed FROM tasks WHERE user_id = ? ORDER BY due_date DESC LIMIT 20').all(req.params.id);
  const exams = db.prepare('SELECT id, title, exam_date, exam_time, location FROM exams WHERE user_id = ? ORDER BY exam_date ASC').all(req.params.id);

  return res.json({ user: mapUserRow(user), courses, tasks, exams });
});

app.put('/api/admin/users/:id', adminMiddleware, requirePermission('manage_users'), (req, res) => {
  try {
    const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'کاربر یافت نشد.' });

    const { firstName, lastName, phone, university, major, degree, semester } = req.body || {};
    const resolvedFirstName = String(firstName ?? existing.first_name).trim();
    const resolvedLastName = String(lastName ?? existing.last_name).trim();
    const resolvedPhone = String(phone ?? existing.phone).trim();

    if (!resolvedFirstName || !resolvedLastName || !resolvedPhone) {
      return res.status(400).json({ error: 'نام، نام خانوادگی و شماره موبایل الزامی است.' });
    }

    const dup = db
      .prepare('SELECT id FROM users WHERE phone = ? AND id != ?')
      .get(resolvedPhone, req.params.id);
    if (dup) {
      return res.status(409).json({ error: 'این شماره موبایل برای کاربر دیگری ثبت شده است.' });
    }

    db.prepare(
      `UPDATE users SET first_name = ?, last_name = ?, phone = ?, university = ?, major = ?, degree = ?, semester = ? WHERE id = ?`
    ).run(
      resolvedFirstName,
      resolvedLastName,
      resolvedPhone,
      String(university ?? existing.university).trim(),
      String(major ?? existing.major).trim(),
      String(degree ?? existing.degree),
      Number(semester ?? existing.semester),
      req.params.id
    );

    logAdminAction(
      req.admin.name,
      'ویرایش اطلاعات دانشجو',
      `${resolvedFirstName} ${resolvedLastName}`
    );
    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
    return res.json({ user: mapUserRow(updated) });
  } catch (err) {
    console.error('admin user update error:', err);
    return res.status(500).json({ error: 'خطا در ویرایش اطلاعات کاربر.' });
  }
});

app.post('/api/admin/users/:id/reset-password', adminMiddleware, requirePermission('manage_users'), async (req, res) => {
  try {
    const { newPassword } = req.body || {};
    if (!newPassword || String(newPassword).length < 6) {
      return res.status(400).json({ error: 'رمز عبور جدید باید حداقل ۶ کاراکتر باشد.' });
    }
    const existing = db.prepare('SELECT first_name, last_name FROM users WHERE id = ?').get(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'کاربر یافت نشد.' });
    }
    const hash = await bcrypt.hash(String(newPassword), 10);
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, req.params.id);
    logAdminAction(req.admin.name, 'بازنشانی رمز کاربر', `${existing.first_name} ${existing.last_name}`);
    return res.json({ ok: true });
  } catch (err) {
    console.error('admin reset password error:', err);
    return res.status(500).json({ error: 'خطا در بازنشانی رمز عبور.' });
  }
});

app.delete('/api/admin/users/:id', adminMiddleware, requirePermission('delete_users'), (req, res) => {
  const existing = db.prepare('SELECT first_name, last_name FROM users WHERE id = ?').get(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: 'کاربر یافت نشد.' });
  }
  db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
  logAdminAction(req.admin.name, 'حذف حساب دانشجو', `${existing.first_name} ${existing.last_name}`);
  return res.json({ ok: true });
});

// ================= ANNOUNCEMENTS (ADMIN) =================

app.get('/api/admin/announcements', adminMiddleware, requirePermission('manage_announcements'), (_req, res) => {
  const rows = db.prepare('SELECT * FROM announcements ORDER BY created_at DESC').all();
  return res.json({
    announcements: rows.map((r) => ({
      id: r.id,
      title: r.title,
      message: r.message,
      type: r.type,
      isActive: Boolean(r.is_active),
      createdBy: r.created_by,
      createdAt: r.created_at,
    })),
  });
});

app.post('/api/admin/announcements', adminMiddleware, requirePermission('manage_announcements'), (req, res) => {
  const { title, message, type } = req.body || {};
  if (!title?.trim() || !message?.trim()) {
    return res.status(400).json({ error: 'عنوان و متن اطلاعیه الزامی است.' });
  }
  const id = `ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  db.prepare(
    'INSERT INTO announcements (id, title, message, type, is_active, created_by, created_at) VALUES (?, ?, ?, ?, 1, ?, ?)'
  ).run(id, title.trim(), message.trim(), type || 'info', req.admin.name, new Date().toISOString());

  logAdminAction(req.admin.name, 'انتشار اطلاعیه سراسری', title.trim());
  return res.status(201).json({ ok: true, id });
});

app.patch('/api/admin/announcements/:id', adminMiddleware, requirePermission('manage_announcements'), (req, res) => {
  const row = db.prepare('SELECT is_active, title FROM announcements WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'اطلاعیه یافت نشد.' });
  const nextActive = row.is_active ? 0 : 1;
  db.prepare('UPDATE announcements SET is_active = ? WHERE id = ?').run(nextActive, req.params.id);
  logAdminAction(req.admin.name, nextActive ? 'فعال‌سازی اطلاعیه' : 'غیرفعال‌سازی اطلاعیه', row.title);
  return res.json({ ok: true });
});

app.delete('/api/admin/announcements/:id', adminMiddleware, requirePermission('manage_announcements'), (req, res) => {
  const row = db.prepare('SELECT title FROM announcements WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'اطلاعیه یافت نشد.' });
  db.prepare('DELETE FROM announcements WHERE id = ?').run(req.params.id);
  logAdminAction(req.admin.name, 'حذف اطلاعیه', row.title);
  return res.json({ ok: true });
});

// ================= SUB-ADMINS MANAGEMENT (SUPER ADMIN ONLY) =================

app.get('/api/admin/admins', adminMiddleware, requireSuperAdmin, (_req, res) => {
  const rows = db.prepare('SELECT * FROM admins ORDER BY created_at DESC').all();
  return res.json({
    admins: rows.map((r) => ({
      id: r.id,
      name: r.name,
      username: r.username,
      role: r.role,
      permissions: JSON.parse(r.permissions_json || '[]'),
      isActive: Boolean(r.is_active),
      createdAt: r.created_at,
    })),
  });
});

app.post('/api/admin/admins', adminMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const { name, username, password, permissions } = req.body || {};
    const cleanUser = String(username || '').trim().toLowerCase();

    if (!name?.trim() || !cleanUser || !password) {
      return res.status(400).json({ error: 'نام، نام کاربری و رمز عبور الزامی هستند.' });
    }
    if (cleanUser === ADMIN_USERNAME || cleanUser === 'superadmin') {
      return res.status(400).json({ error: 'این نام کاربری برای ادمین اصلی رزرو شده است.' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: 'رمز عبور باید حداقل ۶ کاراکتر باشد.' });
    }

    const dup = db.prepare('SELECT id FROM admins WHERE lower(username) = ?').get(cleanUser);
    if (dup) {
      return res.status(409).json({ error: 'این نام کاربری قبلاً ثبت شده است.' });
    }

    const id = `adm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const hash = await bcrypt.hash(String(password), 10);
    const perms = Array.isArray(permissions)
      ? permissions.filter((p) => ALL_ADMIN_PERMISSIONS.includes(p))
      : [];

    db.prepare(
      'INSERT INTO admins (id, name, username, password_hash, role, permissions_json, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?)'
    ).run(id, name.trim(), cleanUser, hash, 'admin', JSON.stringify(perms), new Date().toISOString());

    logAdminAction('ادمین اصلی', 'انتصاب ادمین جدید', `${name.trim()} (${cleanUser})`);
    return res.status(201).json({ ok: true, id });
  } catch (err) {
    console.error('create sub-admin error:', err);
    return res.status(500).json({ error: 'خطا در ایجاد ادمین جدید.' });
  }
});

app.put('/api/admin/admins/:id', adminMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const row = db.prepare('SELECT * FROM admins WHERE id = ?').get(req.params.id);
    if (!row) return res.status(404).json({ error: 'ادمین یافت نشد.' });

    const { name, permissions, isActive, newPassword } = req.body || {};
    if (newPassword !== undefined && String(newPassword).length > 0 && String(newPassword).length < 6) {
      return res.status(400).json({ error: 'رمز عبور جدید باید حداقل ۶ کاراکتر باشد.' });
    }

    const perms = Array.isArray(permissions)
      ? permissions.filter((p) => ALL_ADMIN_PERMISSIONS.includes(p))
      : JSON.parse(row.permissions_json || '[]');
    const nextActive = typeof isActive === 'boolean' ? (isActive ? 1 : 0) : row.is_active;

    db.prepare(
      'UPDATE admins SET name = ?, permissions_json = ?, is_active = ? WHERE id = ?'
    ).run(String(name ?? row.name).trim(), JSON.stringify(perms), nextActive, req.params.id);

    if (newPassword && String(newPassword).length >= 6) {
      const hash = await bcrypt.hash(String(newPassword), 10);
      db.prepare('UPDATE admins SET password_hash = ? WHERE id = ?').run(hash, req.params.id);
    }

    logAdminAction('ادمین اصلی', 'بروزرسانی دسترسی ادمین', row.name);
    return res.json({ ok: true });
  } catch (err) {
    console.error('update sub-admin error:', err);
    return res.status(500).json({ error: 'خطا در بروزرسانی ادمین.' });
  }
});

app.delete('/api/admin/admins/:id', adminMiddleware, requireSuperAdmin, (req, res) => {
  const row = db.prepare('SELECT name, username FROM admins WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'ادمین یافت نشد.' });

  db.prepare('DELETE FROM admins WHERE id = ?').run(req.params.id);
  logAdminAction('ادمین اصلی', 'برکناری و حذف ادمین', `${row.name} (${row.username})`);
  return res.json({ ok: true });
});

// ================= AUDIT LOGS =================

app.get('/api/admin/logs', adminMiddleware, requirePermission('view_logs'), (_req, res) => {
  const rows = db
    .prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 100')
    .all();
  return res.json({
    logs: rows.map((r) => ({
      id: r.id,
      adminName: r.admin_name,
      action: r.action,
      target: r.target,
      createdAt: r.created_at,
    })),
  });
});

// ================= ADMIN BACKUP & RESTORE =================

const BACKUP_TABLES = [
  'users',
  'courses',
  'timetable_blocks',
  'tasks',
  'exams',
  'study_sessions',
  'admins',
  'announcements',
  'audit_logs',
  'push_subscriptions',
];

app.get('/api/admin/backup', adminMiddleware, requireSuperAdmin, (_req, res) => {
  try {
    const tables = {};
    for (const table of BACKUP_TABLES) {
      tables[table] = db.prepare(`SELECT * FROM ${table}`).all();
    }
    logAdminAction('ادمین اصلی', 'دانلود بکاپ کامل دیتابیس', `${tables.users.length} کاربر`);
    return res.json({
      version: 1,
      app: 'planerjo',
      exportedAt: new Date().toISOString(),
      tables,
    });
  } catch (err) {
    console.error('admin backup error:', err);
    return res.status(500).json({ error: 'خطا در تهیه بکاپ دیتابیس.' });
  }
});

app.post('/api/admin/restore', adminMiddleware, requireSuperAdmin, (req, res) => {
  try {
    const { backup, mode = 'merge' } = req.body || {};
    if (!backup || backup.version !== 1 || !backup.tables || typeof backup.tables !== 'object') {
      return res.status(400).json({ error: 'فایل بکاپ معتبر نیست.' });
    }
    if (mode !== 'merge' && mode !== 'replace') {
      return res.status(400).json({ error: 'حالت بازیابی نامعتبر است.' });
    }

    const counts = {};
    db.exec('PRAGMA foreign_keys = OFF; BEGIN;');
    try {
      if (mode === 'replace') {
        for (const table of [...BACKUP_TABLES].reverse()) {
          db.prepare(`DELETE FROM ${table}`).run();
        }
      }

      for (const table of BACKUP_TABLES) {
        const rows = Array.isArray(backup.tables[table]) ? backup.tables[table] : [];
        counts[table] = 0;
        if (rows.length === 0) continue;

        const tableCols = db
          .prepare(`PRAGMA table_info(${table})`)
          .all()
          .map((c) => c.name);
        if (tableCols.length === 0) continue;

        const verb = mode === 'replace' ? 'INSERT OR REPLACE' : 'INSERT OR IGNORE';
        const placeholders = tableCols.map(() => '?').join(', ');
        const stmt = db.prepare(
          `${verb} INTO ${table} (${tableCols.join(', ')}) VALUES (${placeholders})`
        );

        for (const row of rows) {
          if (!row || typeof row !== 'object') continue;
          const values = tableCols.map((col) => (row[col] === undefined ? null : row[col]));
          const info = stmt.run(...values);
          if (info.changes > 0) counts[table] += 1;
        }
      }

      db.exec('COMMIT; PRAGMA foreign_keys = ON;');
    } catch (innerErr) {
      db.exec('ROLLBACK; PRAGMA foreign_keys = ON;');
      throw innerErr;
    }

    logAdminAction(
      'ادمین اصلی',
      mode === 'replace' ? 'بازیابی کامل بکاپ' : 'ادغام بکاپ در دیتابیس',
      `${counts.users ?? 0} کاربر`
    );
    return res.json({ ok: true, restored: counts });
  } catch (err) {
    console.error('admin restore error:', err);
    return res.status(500).json({ error: 'خطا در بازیابی فایل بکاپ.' });
  }
});

// ================= WEB PUSH =================

app.get('/api/push/vapid-public-key', (_req, res) => {
  return res.json({ publicKey: getVapidPublicKey() });
});

app.get('/api/push/status', authMiddleware, (req, res) => {
  return res.json({ subscribed: hasUserSubscription(req.userId) });
});

app.post('/api/push/subscribe', authMiddleware, (req, res) => {
  try {
    const subscription = req.body?.subscription;
    const ua = String(req.headers['user-agent'] || '').slice(0, 255);
    saveSubscription(req.userId, subscription, ua);
    return res.json({ ok: true });
  } catch (err) {
    return res.status(400).json({ error: err?.message || 'خطا در ثبت اشتراک اعلان.' });
  }
});

app.delete('/api/push/unsubscribe', authMiddleware, (req, res) => {
  try {
    const endpoint = req.body?.endpoint ? String(req.body.endpoint) : '';
    removeSubscription(req.userId, endpoint);
    return res.json({ ok: true });
  } catch {
    return res.status(500).json({ error: 'خطا در لغو اشتراک اعلان.' });
  }
});

app.post('/api/push/test', authMiddleware, async (req, res) => {
  try {
    const sentCount = await sendTestPush(req.userId);
    if (sentCount === 0) {
      return res.status(400).json({
        error: 'هیچ اشتراک فعالی برای ارسال اعلان یافت نشد. ابتدا اعلان پس‌زمینه را فعال کنید.',
      });
    }
    return res.json({ ok: true, sentCount });
  } catch {
    return res.status(500).json({ error: 'خطا در ارسال اعلان آزمایشی.' });
  }
});

// ================= SERVE FRONTEND IN PRODUCTION =================

const distDir = path.resolve('dist');
if (fs.existsSync(distDir)) {
  app.use(
    express.static(distDir, {
      setHeaders(res, filePath) {
        if (filePath.endsWith('sw.js') || filePath.endsWith('manifest.webmanifest')) {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        }
      },
    })
  );
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    return res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Planerjo server running on http://0.0.0.0:${PORT}`);
  startPushScheduler();
});
