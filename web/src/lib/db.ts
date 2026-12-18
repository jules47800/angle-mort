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

CREATE TABLE IF NOT EXISTS agent_runs (
  id TEXT PRIMARY KEY,
  test_id TEXT NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
  batch TEXT NOT NULL,
  model TEXT NOT NULL,
  status TEXT NOT NULL,
  x REAL,
  y REAL,
  confidence TEXT,
  success INTEGER,
  element TEXT NOT NULL DEFAULT '',
  reasoning TEXT NOT NULL DEFAULT '',
  answer TEXT NOT NULL DEFAULT '',
  error TEXT,
  cost REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_agent_runs_test ON agent_runs(test_id);
-- v4 : objectif et clôture des séances, libellé de confiance, suivi du regard (migrations ci-dessous)

CREATE TABLE IF NOT EXISTS personas (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  initials TEXT NOT NULL,
  aisance INTEGER NOT NULL,
  rythme INTEGER NOT NULL,
  vue INTEGER NOT NULL,
  tags TEXT NOT NULL DEFAULT '[]',
  behavior TEXT NOT NULL,
  created_at TEXT NOT NULL
);
-- v5 : prototypes recréés par l'IA, tests de parcours (DEC-61) ; v6 : pari posé après le partage (DEC-64)
CREATE TABLE IF NOT EXISTS prototypes (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  format TEXT NOT NULL DEFAULT 'mobile',
  source_type TEXT NOT NULL,
  source_ref TEXT NOT NULL DEFAULT '',
  focus TEXT NOT NULL DEFAULT '',
  html TEXT NOT NULL DEFAULT '',
  screens TEXT NOT NULL DEFAULT '[]',
  plan TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL,
  progress TEXT NOT NULL DEFAULT '',
  error TEXT,
  warnings TEXT NOT NULL DEFAULT '[]',
  cost REAL NOT NULL DEFAULT 0,
  model TEXT NOT NULL DEFAULT '',
  origin_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_participants_test ON participants(test_id);
CREATE INDEX IF NOT EXISTS idx_panel_answers_test ON panel_answers(test_id);
CREATE INDEX IF NOT EXISTS idx_sessions_test ON sessions(test_id);
`;

/** Schéma et migrations légères, idempotents. */
function migrate(conn: DatabaseSync): void {
  conn.exec(SCHEMA);
  const cols = (conn.prepare("PRAGMA table_info(tests)").all() as { name: string }[]).map((c) => c.name);
  if (!cols.includes("image_source")) conn.exec("ALTER TABLE tests ADD COLUMN image_source TEXT NOT NULL DEFAULT 'import'");
  if (!cols.includes("source_url")) conn.exec("ALTER TABLE tests ADD COLUMN source_url TEXT");
  if (!cols.includes("page_elements")) conn.exec("ALTER TABLE tests ADD COLUMN page_elements TEXT NOT NULL DEFAULT '[]'");
  if (!cols.includes("audit")) conn.exec("ALTER TABLE tests ADD COLUMN audit TEXT NOT NULL DEFAULT '[]'");
  if (!cols.includes("guess_label")) conn.exec("ALTER TABLE tests ADD COLUMN guess_label TEXT NOT NULL DEFAULT 'devine'");
  if (!cols.includes("eye_tracking")) conn.exec("ALTER TABLE tests ADD COLUMN eye_tracking INTEGER NOT NULL DEFAULT 0");
  if (!cols.includes("prototype_id")) conn.exec("ALTER TABLE tests ADD COLUMN prototype_id TEXT");
  if (!cols.includes("start_screen")) conn.exec("ALTER TABLE tests ADD COLUMN start_screen TEXT");
  if (!cols.includes("goal_screens")) conn.exec("ALTER TABLE tests ADD COLUMN goal_screens TEXT NOT NULL DEFAULT '[]'");
  if (!cols.includes("ai_notes")) conn.exec("ALTER TABLE tests ADD COLUMN ai_notes TEXT");
  if (!cols.includes("bet_at")) conn.exec("ALTER TABLE tests ADD COLUMN bet_at TEXT");
  const scols = (conn.prepare("PRAGMA table_info(sessions)").all() as { name: string }[]).map((c) => c.name);
  if (!scols.includes("target")) conn.exec("ALTER TABLE sessions ADD COLUMN target INTEGER");
  if (!scols.includes("closes_at")) conn.exec("ALTER TABLE sessions ADD COLUMN closes_at TEXT");
  const pcols = (conn.prepare("PRAGMA table_info(participants)").all() as { name: string }[]).map((c) => c.name);
  if (!pcols.includes("gaze")) conn.exec("ALTER TABLE participants ADD COLUMN gaze TEXT");
  if (!pcols.includes("path")) conn.exec("ALTER TABLE participants ADD COLUMN path TEXT");
  const acols = (conn.prepare("PRAGMA table_info(panel_answers)").all() as { name: string }[]).map((c) => c.name);
  if (!acols.includes("path")) conn.exec("ALTER TABLE panel_answers ADD COLUMN path TEXT");
}

function open(): DatabaseSync {
  mkdirSync(UPLOAD_DIR, { recursive: true });
  // Attente de 5 s si un autre processus écrit (le build lance plusieurs workers).
  return new DatabaseSync(path.join(DATA_DIR, "angle-mort.db"), { timeout: 5000 });
}

// Une seule connexion par processus, y compris quand le serveur de dev recharge les modules.
// Ouverte au premier usage seulement : importer ce module (au build) ne touche pas au disque.
// Le schéma est rejoué s'il a changé depuis l'ouverture (rechargement à chaud en développement).
const g = globalThis as unknown as { __amDb?: DatabaseSync; __amSchema?: string };
function instance(): DatabaseSync {
  g.__amDb ??= open();
  if (g.__amSchema !== SCHEMA) {
    migrate(g.__amDb);
    g.__amSchema = SCHEMA;
  }
  return g.__amDb;
}

export const db = new Proxy({} as DatabaseSync, {
  get(_target, prop) {
    const real = instance();
    const value = Reflect.get(real, prop, real) as unknown;
    return typeof value === "function" ? value.bind(real) : value;
  },
});
