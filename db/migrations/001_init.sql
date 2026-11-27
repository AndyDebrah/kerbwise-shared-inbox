CREATE TABLE IF NOT EXISTS conversations (
  id BIGSERIAL PRIMARY KEY,
  channel TEXT NOT NULL CHECK (channel IN ('whatsapp', 'web')),
  customer_key TEXT NOT NULL,
  customer_name TEXT,
  phone TEXT,
  email TEXT,
  resolved BOOLEAN NOT NULL DEFAULT false,
  last_customer_message_at TIMESTAMPTZ,
  last_message_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (channel, customer_key)
);
CREATE TABLE IF NOT EXISTS conversation_sources (
  source TEXT NOT NULL,
  source_id TEXT NOT NULL,
  conversation_id BIGINT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  PRIMARY KEY (source, source_id)
);
CREATE TABLE IF NOT EXISTS messages (
  id BIGSERIAL PRIMARY KEY,
  conversation_id BIGINT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  source_id TEXT UNIQUE,
  sender TEXT NOT NULL CHECK (sender IN ('customer', 'staff')),
  sender_name TEXT,
  body TEXT NOT NULL DEFAULT '',
  message_type TEXT NOT NULL DEFAULT 'text',
  provider_id TEXT UNIQUE,
  client_ref TEXT UNIQUE,
  status TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('received', 'sending', 'queued', 'sent', 'delivered', 'read', 'failed', 'unknown')),
  error TEXT,
  created_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS messages_conversation_created_idx ON messages(conversation_id, created_at, id);
CREATE INDEX IF NOT EXISTS conversations_waiting_idx ON conversations(resolved, last_customer_message_at DESC);
CREATE TABLE IF NOT EXISTS app_state (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
