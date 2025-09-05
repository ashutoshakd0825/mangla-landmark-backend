CREATE TABLE IF NOT EXISTS owners (
  id SERIAL PRIMARY KEY,
  flat_no TEXT NOT NULL,
  name    TEXT NOT NULL,
  contact TEXT NOT NULL,
  sqft    INTEGER NOT NULL,
  parking TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS expenses (
  id SERIAL PRIMARY KEY,
  category TEXT NOT NULL,
  amount   INTEGER NOT NULL,
  date     DATE NOT NULL,
  note     TEXT
);

CREATE TABLE IF NOT EXISTS receipts (
  id SERIAL PRIMARY KEY,
  receipt_id TEXT UNIQUE NOT NULL,
  date     DATE NOT NULL,
  flat_no  TEXT NOT NULL,
  name     TEXT NOT NULL,
  month    TEXT NOT NULL,
  mode     TEXT NOT NULL,
  txn_id   TEXT NOT NULL,
  amount   INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS announcements (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  date  DATE NOT NULL
);
