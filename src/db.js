'use strict';
const { DatabaseSync } = require('node:sqlite');
const crypto = require('node:crypto');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL, email TEXT NOT NULL, phone TEXT,
  from_city TEXT NOT NULL, to_city TEXT NOT NULL,
  date_from TEXT NOT NULL, date_to TEXT NOT NULL,
  size TEXT NOT NULL, description TEXT NOT NULL, item_value INTEGER,
  listing_url TEXT,
  price_driver INTEGER NOT NULL, price_fee INTEGER NOT NULL, distance_km INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'offen',
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS rides (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL, email TEXT NOT NULL, phone TEXT,
  from_city TEXT NOT NULL, via TEXT, to_city TEXT NOT NULL,
  date TEXT NOT NULL, max_size TEXT NOT NULL,
  ride_url TEXT, vehicle TEXT,
  status TEXT NOT NULL DEFAULT 'aktiv',
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS matches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  request_id INTEGER NOT NULL REFERENCES requests(id),
  ride_id INTEGER NOT NULL REFERENCES rides(id),
  status TEXT NOT NULL,
  detour_km INTEGER,
  pickup_code TEXT, delivery_code TEXT,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(request_id, ride_id)
);
CREATE TABLE IF NOT EXISTS ratings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  match_id INTEGER NOT NULL REFERENCES matches(id),
  by_role TEXT NOT NULL,
  stars INTEGER NOT NULL, comment TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(match_id, by_role)
);
CREATE TABLE IF NOT EXISTS mails (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  to_addr TEXT NOT NULL, subject TEXT NOT NULL, body TEXT NOT NULL,
  sent INTEGER NOT NULL DEFAULT 0, error TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`;

function open(file) {
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  db.exec(SCHEMA);
  return db;
}

const token = () => crypto.randomBytes(18).toString('base64url');
const code = () => String(crypto.randomInt(100000, 1000000));

module.exports = { open, token, code };
