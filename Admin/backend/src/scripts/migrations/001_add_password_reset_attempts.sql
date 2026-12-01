ALTER TABLE password_reset_tokens
  ADD COLUMN attempts INT UNSIGNED NOT NULL DEFAULT 0 AFTER expires_at;
