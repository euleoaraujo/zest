import * as SQLite from 'expo-sqlite';
import { Category, ExpenseWithCategory, User } from '../types';
import { initialCategories } from './seed';

let databaseInstance: SQLite.SQLiteDatabase | null = null;

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!databaseInstance) {
    databaseInstance = await SQLite.openDatabaseAsync('zest.db');
    await setupDatabase(databaseInstance);
  }
  return databaseInstance;
}

async function setupDatabase(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      icon TEXT NOT NULL,
      color TEXT NOT NULL,
      is_shortcut INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL DEFAULT 1,
      amount REAL NOT NULL,
      category_id INTEGER NOT NULL,
      description TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
      FOREIGN KEY (category_id) REFERENCES categories (id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      daily_goal REAL NOT NULL DEFAULT 0,
      profession TEXT,
      salary REAL,
      daily_goal_type TEXT DEFAULT 'month',
      daily_goal_date TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS session (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      user_id INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );
  `);

  // Migração automática para adicionar user_id caso a tabela expenses já exista
  try {
    const tableInfo = await db.getAllAsync<{ name: string }>(
      'PRAGMA table_info(expenses);'
    );
    const hasUserId = tableInfo.some((col) => col.name === 'user_id');
    if (!hasUserId) {
      await db.execAsync('ALTER TABLE expenses ADD COLUMN user_id INTEGER NOT NULL DEFAULT 1;');
    }
  } catch {}

  // Migrações automáticas para a tabela users
  try {
    const userTableInfo = await db.getAllAsync<{ name: string }>(
      'PRAGMA table_info(users);'
    );
    const hasDailyGoal = userTableInfo.some((col) => col.name === 'daily_goal');
    if (!hasDailyGoal) {
      await db.execAsync('ALTER TABLE users ADD COLUMN daily_goal REAL NOT NULL DEFAULT 0;');
    }
    const hasProfession = userTableInfo.some((col) => col.name === 'profession');
    if (!hasProfession) {
      await db.execAsync('ALTER TABLE users ADD COLUMN profession TEXT;');
    }
    const hasSalary = userTableInfo.some((col) => col.name === 'salary');
    if (!hasSalary) {
      await db.execAsync('ALTER TABLE users ADD COLUMN salary REAL;');
    }
    const hasDailyGoalType = userTableInfo.some((col) => col.name === 'daily_goal_type');
    if (!hasDailyGoalType) {
      await db.execAsync("ALTER TABLE users ADD COLUMN daily_goal_type TEXT DEFAULT 'month';");
    }
    const hasDailyGoalDate = userTableInfo.some((col) => col.name === 'daily_goal_date');
    if (!hasDailyGoalDate) {
      await db.execAsync('ALTER TABLE users ADD COLUMN daily_goal_date TEXT;');
    }
  } catch {}

  const categoryCountResult = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM categories;'
  );

  if (!categoryCountResult || categoryCountResult.count === 0) {
    for (const cat of initialCategories) {
      await db.runAsync(
        'INSERT INTO categories (name, icon, color, is_shortcut) VALUES (?, ?, ?, ?);',
        [cat.name, cat.icon, cat.color, cat.is_shortcut]
      );
    }
  } else {
    await db.runAsync("UPDATE categories SET color = '#EF4444' WHERE name = 'Farmácia' AND color = '#EC4899';");
  }
}

async function resolveUserId(userId?: number): Promise<number> {
  if (userId && userId > 0) return userId;
  const session = await getActiveSession();
  return session?.id || 1;
}

export async function fetchCategories(): Promise<Category[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<Category>(
    'SELECT id, name, icon, color, is_shortcut FROM categories ORDER BY is_shortcut DESC, id ASC;'
  );
  return rows;
}

export function getLocalDateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLocalMonthString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export async function fetchTodayExpenses(userId?: number): Promise<ExpenseWithCategory[]> {
  const db = await getDatabase();
  const activeUserId = await resolveUserId(userId);
  const todayStr = getLocalDateString();

  const rows = await db.getAllAsync<ExpenseWithCategory>(
    `SELECT 
      e.id,
      e.user_id,
      e.amount,
      e.category_id,
      e.description,
      e.created_at,
      c.name AS category_name,
      c.icon AS category_icon,
      c.color AS category_color
    FROM expenses e
    INNER JOIN categories c ON e.category_id = c.id
    WHERE e.user_id = ? AND substr(replace(e.created_at, 'T', ' '), 1, 10) = ?
    ORDER BY e.created_at DESC, e.id DESC;`,
    [activeUserId, todayStr]
  );
  return rows;
}

export async function insertExpense(
  amount: number,
  categoryId: number,
  description?: string,
  userId?: number
): Promise<number> {
  const db = await getDatabase();
  const activeUserId = await resolveUserId(userId);
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  const formattedNow = `${y}-${m}-${d} ${hh}:${mm}:${ss}`;

  const result = await db.runAsync(
    'INSERT INTO expenses (user_id, amount, category_id, description, created_at) VALUES (?, ?, ?, ?, ?);',
    [activeUserId, amount, categoryId, description?.trim() || null, formattedNow]
  );
  return result.lastInsertRowId;
}

export async function deleteExpenseById(id: number, userId?: number): Promise<void> {
  const db = await getDatabase();
  if (userId && userId > 0) {
    await db.runAsync('DELETE FROM expenses WHERE id = ? AND user_id = ?;', [id, userId]);
  } else {
    await db.runAsync('DELETE FROM expenses WHERE id = ?;', [id]);
  }
}

export async function fetchTodayTotal(userId?: number): Promise<number> {
  const db = await getDatabase();
  const activeUserId = await resolveUserId(userId);
  const todayStr = getLocalDateString();

  const result = await db.getFirstAsync<{ total: number | null }>(
    "SELECT SUM(amount) as total FROM expenses WHERE user_id = ? AND substr(replace(created_at, 'T', ' '), 1, 10) = ?;",
    [activeUserId, todayStr]
  );

  return result?.total || 0;
}

export async function fetchAllExpenses(userId?: number): Promise<ExpenseWithCategory[]> {
  const db = await getDatabase();
  const activeUserId = await resolveUserId(userId);
  const rows = await db.getAllAsync<ExpenseWithCategory>(
    `SELECT 
      e.id,
      e.user_id,
      e.amount,
      e.category_id,
      e.description,
      e.created_at,
      c.name AS category_name,
      c.icon AS category_icon,
      c.color AS category_color
    FROM expenses e
    INNER JOIN categories c ON e.category_id = c.id
    WHERE e.user_id = ?
    ORDER BY e.created_at DESC;`,
    [activeUserId]
  );
  return rows;
}

export async function fetchAllTotal(userId?: number): Promise<number> {
  const db = await getDatabase();
  const activeUserId = await resolveUserId(userId);
  const result = await db.getFirstAsync<{ total: number | null }>(
    'SELECT SUM(amount) as total FROM expenses WHERE user_id = ?;',
    [activeUserId]
  );

  return result?.total || 0;
}

export async function fetchMonthTotal(userId?: number): Promise<number> {
  const db = await getDatabase();
  const activeUserId = await resolveUserId(userId);
  const monthStr = getLocalMonthString();

  const result = await db.getFirstAsync<{ total: number | null }>(
    "SELECT SUM(amount) as total FROM expenses WHERE user_id = ? AND substr(replace(created_at, 'T', ' '), 1, 7) = ?;",
    [activeUserId, monthStr]
  );

  return result?.total || 0;
}

// -------------------------------------------------------------
// Funções de Autenticação e Usuário
// -------------------------------------------------------------

export async function createUser(
  name: string,
  email: string,
  password: string,
  dailyGoal: number = 0
): Promise<User> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const normalizedEmail = email.trim().toLowerCase();

  const result = await db.runAsync(
    'INSERT INTO users (name, email, password, daily_goal, profession, salary, daily_goal_type, daily_goal_date, created_at) VALUES (?, ?, ?, ?, NULL, NULL, "month", NULL, ?);',
    [name.trim(), normalizedEmail, password, dailyGoal, now]
  );

  return {
    id: result.lastInsertRowId,
    name: name.trim(),
    email: normalizedEmail,
    daily_goal: dailyGoal,
    profession: null,
    salary: null,
    daily_goal_type: 'month',
    daily_goal_date: null,
    created_at: now,
  };
}

export async function authenticateUser(
  email: string,
  password: string
): Promise<User | null> {
  const db = await getDatabase();
  const normalizedEmail = email.trim().toLowerCase();

  const user = await db.getFirstAsync<User>(
    'SELECT id, name, email, daily_goal, profession, salary, daily_goal_type, daily_goal_date, created_at FROM users WHERE email = ? AND password = ?;',
    [normalizedEmail, password]
  );

  return user || null;
}

export async function findUserByEmail(email: string): Promise<User | null> {
  const db = await getDatabase();
  const normalizedEmail = email.trim().toLowerCase();

  const user = await db.getFirstAsync<User>(
    'SELECT id, name, email, daily_goal, profession, salary, daily_goal_type, daily_goal_date, created_at FROM users WHERE email = ?;',
    [normalizedEmail]
  );

  return user || null;
}

export async function updateUserPassword(
  email: string,
  newPassword: string
): Promise<boolean> {
  const db = await getDatabase();
  const normalizedEmail = email.trim().toLowerCase();

  const result = await db.runAsync(
    'UPDATE users SET password = ? WHERE email = ?;',
    [newPassword, normalizedEmail]
  );

  return result.changes > 0;
}

export async function updateUserSalary(
  userId: number,
  profession: string,
  salary: number
): Promise<boolean> {
  const db = await getDatabase();
  const result = await db.runAsync(
    'UPDATE users SET profession = ?, salary = ? WHERE id = ?;',
    [profession.trim(), salary, userId]
  );
  return result.changes > 0;
}

export async function updateUserDailyGoal(
  userId: number,
  dailyGoal: number,
  goalType: 'month' | 'today' = 'month',
  goalDate?: string
): Promise<boolean> {
  const db = await getDatabase();
  const result = await db.runAsync(
    'UPDATE users SET daily_goal = ?, daily_goal_type = ?, daily_goal_date = ? WHERE id = ?;',
    [dailyGoal, goalType, goalDate || null, userId]
  );
  return result.changes > 0;
}

export async function updateUserProfile(
  id: number,
  name: string,
  email: string,
  newPassword?: string
): Promise<User | null> {
  const db = await getDatabase();
  const normalizedEmail = email.trim().toLowerCase();

  if (newPassword && newPassword.trim().length > 0) {
    await db.runAsync(
      'UPDATE users SET name = ?, email = ?, password = ? WHERE id = ?;',
      [name.trim(), normalizedEmail, newPassword.trim(), id]
    );
  } else {
    await db.runAsync(
      'UPDATE users SET name = ?, email = ? WHERE id = ?;',
      [name.trim(), normalizedEmail, id]
    );
  }

  const updated = await db.getFirstAsync<User>(
    'SELECT id, name, email, daily_goal, profession, salary, daily_goal_type, daily_goal_date, created_at FROM users WHERE id = ?;',
    [id]
  );

  return updated || null;
}

export async function getActiveSession(): Promise<User | null> {
  const db = await getDatabase();
  const session = await db.getFirstAsync<{ user_id: number }>(
    'SELECT user_id FROM session WHERE id = 1;'
  );

  if (!session) return null;

  const user = await db.getFirstAsync<User>(
    'SELECT id, name, email, daily_goal, profession, salary, daily_goal_type, daily_goal_date, created_at FROM users WHERE id = ?;',
    [session.user_id]
  );

  return user || null;
}

export async function saveSession(userId: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'INSERT OR REPLACE INTO session (id, user_id) VALUES (1, ?);',
    [userId]
  );
}

export async function clearSession(): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM session WHERE id = 1;');
}

export async function deleteUserAccount(userId: number): Promise<void> {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM expenses WHERE user_id = ?;', [userId]);
    await db.runAsync('DELETE FROM users WHERE id = ?;', [userId]);
    await db.runAsync('DELETE FROM session WHERE user_id = ?;', [userId]);
  });
}

export async function syncRemoteExpensesToLocal(expenses: ExpenseWithCategory[]): Promise<void> {
  if (!expenses || expenses.length === 0) return;
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    for (const exp of expenses) {
      try {
        await db.runAsync(
          'INSERT OR REPLACE INTO expenses (id, user_id, amount, category_id, description, created_at) VALUES (?, ?, ?, ?, ?, ?);',
          [exp.id, exp.user_id ?? 1, exp.amount, exp.category_id, exp.description || null, exp.created_at]
        );
      } catch {}
    }
  });
}

