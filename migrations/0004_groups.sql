CREATE TABLE group_progress (
  code TEXT NOT NULL,
  device_id TEXT NOT NULL,
  said INTEGER NOT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (code, device_id)
);
