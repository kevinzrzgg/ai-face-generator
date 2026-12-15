-- Shipsite's contact contract (Studio's inbox view and the QA probe) reads
-- shipsite_contact_messages per row as:
--   id ("msg_" + 16 hex), path, payload (JSON text with name, email,
--   message), created_at — beside this site's own columns. The table here
-- predates that shape (uuid ids, plain columns, no path or payload), so the
-- two columns are added and existing rows are backfilled from them.
-- Applied with
--   npx wrangler d1 migrations apply DB --env preview --remote
--   npx wrangler d1 migrations apply DB --env production --remote
ALTER TABLE shipsite_contact_messages ADD COLUMN payload TEXT;
ALTER TABLE shipsite_contact_messages ADD COLUMN path TEXT;

UPDATE shipsite_contact_messages
SET payload = json_object('name', name, 'email', email, 'message', message),
    path = '/contact/'
WHERE payload IS NULL OR path IS NULL;
