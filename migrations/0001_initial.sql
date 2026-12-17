-- Photo to Watercolor: initial schema (add-only).
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  google_sub TEXT UNIQUE,
  email TEXT,
  name TEXT,
  picture TEXT,
  created_at TEXT
);
CREATE TABLE IF NOT EXISTS oauth_states (
  state_hash TEXT PRIMARY KEY,
  browser_hash TEXT,
  nonce TEXT,
  next_path TEXT,
  expires_at INTEGER
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT,
  expires_at INTEGER,
  created_at TEXT
);
CREATE TABLE IF NOT EXISTS plans (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  tier TEXT,
  status TEXT,
  provider TEXT,
  provider_customer_id TEXT,
  provider_subscription_id TEXT,
  period_start INTEGER,
  period_end INTEGER,
  cancel_at_period_end INTEGER,
  updated_at TEXT
);
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  provider TEXT,
  provider_order_id TEXT UNIQUE,
  tier TEXT,
  amount_usd REAL,
  currency TEXT,
  status TEXT,
  created_at TEXT
);
CREATE TABLE IF NOT EXISTS payment_events (
  event_id TEXT PRIMARY KEY,
  type TEXT,
  processed_at TEXT
);
CREATE TABLE IF NOT EXISTS batch_usage (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  request_id TEXT,
  count INTEGER,
  period_end INTEGER,
  created_at TEXT,
  UNIQUE (user_id, request_id)
);
CREATE TABLE IF NOT EXISTS rate_limits (
  bucket_hash TEXT PRIMARY KEY,
  window_start INTEGER,
  hits INTEGER,
  expires_at INTEGER
);
CREATE TABLE IF NOT EXISTS shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT,
  path TEXT,
  props TEXT,
  occurred_at TEXT,
  sid TEXT
);
CREATE INDEX IF NOT EXISTS idx_shipsite_events_occurred ON shipsite_events (occurred_at);
CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  path TEXT,
  payload TEXT,
  created_at TEXT
);
