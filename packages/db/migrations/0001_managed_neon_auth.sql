-- Older local installs may contain self-managed auth records. Preserve them
-- outside the application schema; Neon Auth owns all new credentials/sessions.
CREATE SCHEMA IF NOT EXISTS "legacy_auth";--> statement-breakpoint
ALTER TABLE "public"."accounts" SET SCHEMA "legacy_auth";--> statement-breakpoint
ALTER TABLE "public"."sessions" SET SCHEMA "legacy_auth";--> statement-breakpoint
ALTER TABLE "public"."verifications" SET SCHEMA "legacy_auth";
