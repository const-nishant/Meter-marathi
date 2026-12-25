CREATE TABLE attempts (
  id INTEGER PRIMARY KEY,
  device_id TEXT NOT NULL,
  lesson_id TEXT NOT NULL,
  turn_id TEXT NOT NULL,
  attempt INTEGER NOT NULL,
  verdict TEXT NOT NULL CHECK (verdict IN ('pass', 'retry')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
