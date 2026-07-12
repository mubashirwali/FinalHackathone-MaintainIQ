const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, 'maintainiq.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('admin','technician','supervisor')),
  createdAt TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS assets (
  id TEXT PRIMARY KEY,
  assetCode TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  category TEXT,
  location TEXT,
  model TEXT,
  condition TEXT DEFAULT 'Good',
  status TEXT NOT NULL DEFAULT 'Operational'
    CHECK(status IN ('Operational','Issue Reported','Under Inspection','Under Maintenance','Out of Service','Retired')),
  lastServiceDate TEXT,
  nextServiceDate TEXT,
  assignedTechnicianId TEXT,
  notes TEXT,
  createdAt TEXT DEFAULT (datetime('now')),
  updatedAt TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (assignedTechnicianId) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS issues (
  id TEXT PRIMARY KEY,
  issueNumber TEXT UNIQUE NOT NULL,
  assetId TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT,
  priority TEXT NOT NULL DEFAULT 'Medium' CHECK(priority IN ('Low','Medium','High','Critical')),
  status TEXT NOT NULL DEFAULT 'Reported'
    CHECK(status IN ('Reported','Assigned','Inspection Started','Maintenance In Progress','Waiting for Parts','Resolved','Closed','Reopened')),
  reporterName TEXT,
  reporterContact TEXT,
  assignedTechnicianId TEXT,
  evidenceUrl TEXT,
  aiSuggested INTEGER DEFAULT 0,
  aiEdited INTEGER DEFAULT 0,
  createdAt TEXT DEFAULT (datetime('now')),
  updatedAt TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (assetId) REFERENCES assets(id),
  FOREIGN KEY (assignedTechnicianId) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS maintenance_records (
  id TEXT PRIMARY KEY,
  issueId TEXT NOT NULL,
  assetId TEXT NOT NULL,
  technicianId TEXT,
  inspectionNotes TEXT,
  workPerformed TEXT,
  partsUsed TEXT,
  cost REAL DEFAULT 0 CHECK(cost >= 0),
  timeSpentMinutes INTEGER,
  finalCondition TEXT,
  evidenceUrl TEXT,
  createdAt TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (issueId) REFERENCES issues(id),
  FOREIGN KEY (assetId) REFERENCES assets(id),
  FOREIGN KEY (technicianId) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS asset_history (
  id TEXT PRIMARY KEY,
  assetId TEXT NOT NULL,
  issueId TEXT,
  actorId TEXT,
  actorName TEXT,
  action TEXT NOT NULL,
  details TEXT,
  createdAt TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (assetId) REFERENCES assets(id)
);
`);

module.exports = db;
