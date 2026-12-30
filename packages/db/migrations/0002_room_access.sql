CREATE TABLE "room_activity" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"room_id" uuid NOT NULL,
	"message" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "room_attempts" (
	"key" text PRIMARY KEY NOT NULL,
	"attempts" integer NOT NULL,
	"until" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "room_members" ADD COLUMN "display_name" text DEFAULT 'Guest' NOT NULL;--> statement-breakpoint
ALTER TABLE "room_members" ADD COLUMN "access" text DEFAULT 'active' NOT NULL;--> statement-breakpoint
ALTER TABLE "room_members" ADD COLUMN "pinned_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "rooms" ADD COLUMN "cover" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "room_activity" ADD CONSTRAINT "room_activity_room_id_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."rooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "room_timeline" ON "room_activity" USING btree ("room_id","created_at");--> statement-breakpoint
CREATE INDEX "attempt_expiry" ON "room_attempts" USING btree ("until");--> statement-breakpoint
CREATE INDEX "member_user" ON "room_members" USING btree ("user_id");--> statement-breakpoint
ALTER TABLE "room_members" ADD CONSTRAINT "member_access" CHECK ("room_members"."access" in ('pending','active','revoked'));