import "server-only";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import path from "node:path";

/**
 * Base locale SQLite, intégrée à Node (aucune dépendance native à compiler).
 * Le fichier vit dans web/data/, ignoré par git.
 */
export const DATA_DIR = path.join(process.cwd(), "data");
export const UPLOAD_DIR = path.join(DATA_DIR, "uploads");

const SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS tests (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  format TEXT NOT NULL DEFAULT 'mobile',
  image TEXT,
  image_w INTEGER,
  image_h INTEGER,
  mission TEXT NOT NULL DEFAULT '',
  mission_short TEXT NOT NULL DEFAULT '',
  correct_zones TEXT NOT NULL DEFAULT '[]',
  bet_rate INTEGER,
  bet_risks TEXT NOT NULL DEFAULT '[]',
  sealed_at TEXT,
  revealed_at TEXT,
  parent_id TEXT,
  demo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  test_id TEXT NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
  code TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  mode TEXT NOT NULL,
  status TEXT NOT NULL,
  opened_at TEXT NOT NULL,
  closed_at TEXT
);

CREATE TABLE IF NOT EXISTS participants (
  id TEXT PRIMARY KEY,
  token TEXT NOT NULL UNIQUE,
  session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  test_id TEXT NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
  joined_at TEXT NOT NULL,
  answered_at TEXT,
  x REAL,
  y REAL,
  confidence TEXT,
  success INTEGER,
  time_ms INTEGER
);

CREATE TABLE IF NOT EXISTS panel_runs (
  id TEXT PRIMARY KEY,
  test_id TEXT NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
  model TEXT NOT NULL,
  passes INTEGER NOT NULL,
  status TEXT NOT NULL,
  total INTEGER NOT NULL,
  done INTEGER NOT NULL DEFAULT 0,
  failed INTEGER NOT NULL DEFAULT 0,
  cost REAL NOT NULL DEFAULT 0,
  error TEXT,
  started_at TEXT NOT NULL,
  finished_at TEXT
);

CREATE TABLE IF NOT EXISTS panel_answers (
  id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL REFERENCES panel_runs(id) ON DELETE CASCADE,
  test_id TEXT NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
  persona TEXT NOT NULL,
  pass INTEGER NOT NULL,
  x REAL NOT NULL,
  y REAL NOT NULL,
  confidence TEXT NOT NULL,
  success INTEGER NOT NULL,
  element TEXT NOT NULL DEFAULT '',
  thought TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS diagnostics (
  id TEXT PRIMARY KEY,
  test_id TEXT NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
  model TEXT NOT NULL,
  status TEXT NOT NULL,
  hypotheses TEXT NOT NULL DEFAULT '[]',
  error TEXT,
  cost REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_participants_test ON participants(test_id);
CREATE INDEX IF NOT EXISTS idx_panel_answers_test ON panel_answers(test_id);
CREATE INDEX IF NOT EXISTS idx_sessions_test ON sessions(test_id);
`;

function open(): DatabaseSync {
  mkdirSync(UPLOAD_DIR, { recursive: true });
  // Attente de 5 s si un autre processus écrit (le build lance plusieurs workers).
  const conn = new DatabaseSync(path.join(DATA_DIR, "angle-mort.db"), { timeout: 5000 });
  conn.exec(SCHEMA);
  return conn;
}

// Une seule connexion par processus, y compris quand le serveur de dev recharge les modules.
// Ouverte au premier usage seulement : importer ce module (au build) ne touche pas au disque.
const g = globalThis as unknown as { __amDb?: DatabaseSync };
const instance = () => g.__amDb ?? (g.__amDb = open());

export const db = new Proxy({} as DatabaseSync, {
  get(_target, prop) {
    const real = instance();
    const value = Reflect.get(real, prop, real) as unknown;
    return typeof value === "function" ? value.bind(real) : value;
  },
});
