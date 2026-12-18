-- Abandoned-checkout recovery (owner request orq_rhdosi41re): a reminder may
-- go to a buyer only when that buyer explicitly agreed to be reminded. The
-- consent lives on the buyer's own row; NULL or 0 means NO consent (the
-- default for every existing row — nothing is contacted until the buyer
-- opts in). Applied with
--   npx wrangler d1 migrations apply DB --env preview --remote
--   npx wrangler d1 migrations apply DB --env production --remote
ALTER TABLE users ADD COLUMN reminder_consent INTEGER;
