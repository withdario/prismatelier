CREATE TABLE generations (
  id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  model_id TEXT NOT NULL,
  kie_model TEXT NOT NULL,
  kind TEXT NOT NULL,
  prompt TEXT NOT NULL DEFAULT '',
  style TEXT,
  params TEXT NOT NULL DEFAULT '{}',
  ref_ids TEXT NOT NULL DEFAULT '[]',
  task_id TEXT,
  status TEXT NOT NULL,                 -- waiting | generating | saving | done | failed
  error TEXT,
  estimate REAL,
  credits REAL,
  outputs TEXT NOT NULL DEFAULT '[]',   -- [{key, type, mime}]
  thumb_key TEXT,
  checked_at INTEGER NOT NULL DEFAULT 0,
  attempts INTEGER NOT NULL DEFAULT 0,  -- how often saving the result was tried
  deleted INTEGER NOT NULL DEFAULT 0    -- 1 = files gone, row kept so the spent total stays right
);
CREATE INDEX generations_created ON generations (created_at DESC, id DESC);
CREATE INDEX generations_status ON generations (status);
CREATE INDEX generations_task ON generations (task_id);

CREATE TABLE uploads (
  id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  name TEXT NOT NULL,
  mime TEXT NOT NULL,
  size INTEGER NOT NULL,
  r2_key TEXT NOT NULL,
  thumb_key TEXT,
  hidden INTEGER NOT NULL DEFAULT 0,    -- 1 = made from a result, not listed under References
  kie_url TEXT,                         -- temporary copy at Kie
  kie_url_at INTEGER
);
CREATE INDEX uploads_created ON uploads (created_at DESC);

-- Input schemas of the Kie models, cached for a day.
CREATE TABLE schemas (
  kie_model TEXT PRIMARY KEY,
  fetched_at INTEGER NOT NULL,
  fields TEXT NOT NULL
);

CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- Wrong passwords per address, to slow down guessing.
CREATE TABLE login_failures (
  ip TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  until INTEGER NOT NULL
);
