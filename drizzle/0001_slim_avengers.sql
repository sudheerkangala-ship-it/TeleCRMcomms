CREATE TYPE "public"."team_type" AS ENUM('buyers', 'sellers', 'interns', 'general');--> statement-breakpoint
ALTER TYPE "public"."user_role" ADD VALUE 'super_admin' BEFORE 'admin';--> statement-breakpoint
ALTER TABLE "teams" ADD COLUMN "team_type" "team_type" DEFAULT 'general' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "password_hash" varchar(255);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "password_salt" varchar(255);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "round_robin_enabled" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "sub_queue" varchar(50);--> statement-breakpoint
ALTER TABLE "contacts" ADD COLUMN "products" text;--> statement-breakpoint
ALTER TABLE "contacts" ADD COLUMN "time_slot" varchar(100);--> statement-breakpoint
ALTER TABLE "contacts" ADD COLUMN "follow_up_date" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "platform_status" ADD COLUMN "rfq_status" varchar(50) DEFAULT 'not_raised_rfq' NOT NULL;--> statement-breakpoint
ALTER TABLE "platform_status" ADD COLUMN "subscription_amount" integer DEFAULT 7500;--> statement-breakpoint
ALTER TABLE "platform_status" ADD COLUMN "subscription_start_date" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "platform_status" ADD COLUMN "subscription_end_date" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "platform_status" ADD COLUMN "subscription_closed_by" uuid;--> statement-breakpoint
ALTER TABLE "platform_status" ADD COLUMN "last_connected_status" varchar(50);--> statement-breakpoint
ALTER TABLE "platform_status" ADD COLUMN "last_response" varchar(50);--> statement-breakpoint
ALTER TABLE "platform_status" ADD COLUMN "last_remarks" text;--> statement-breakpoint
ALTER TABLE "call_logs" ADD COLUMN "connected_status" varchar(50) DEFAULT 'not_connected';--> statement-breakpoint
ALTER TABLE "call_logs" ADD COLUMN "time_slot" varchar(100);--> statement-breakpoint
ALTER TABLE "platform_status" ADD CONSTRAINT "platform_status_subscription_closed_by_users_id_fk" FOREIGN KEY ("subscription_closed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_contacts_follow_up_date" ON "contacts" USING btree ("follow_up_date");