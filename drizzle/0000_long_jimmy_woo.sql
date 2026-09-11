CREATE TYPE "public"."user_role" AS ENUM('admin', 'manager', 'team_lead', 'caller', 'viewer');--> statement-breakpoint
CREATE TYPE "public"."company_category" AS ENUM('buyer', 'seller', 'both');--> statement-breakpoint
CREATE TYPE "public"."contact_type" AS ENUM('buyer', 'seller', 'both', 'unknown');--> statement-breakpoint
CREATE TYPE "public"."interest_level" AS ENUM('hot', 'warm', 'cold', 'dead');--> statement-breakpoint
CREATE TYPE "public"."registered_as" AS ENUM('none', 'buyer', 'seller', 'both');--> statement-breakpoint
CREATE TYPE "public"."call_direction" AS ENUM('inbound', 'outbound');--> statement-breakpoint
CREATE TYPE "public"."call_status" AS ENUM('connected', 'no-answer', 'busy', 'switched-off', 'invalid-number', 'wrong-person', 'call-back-later', 'dnd');--> statement-breakpoint
CREATE TYPE "public"."follow_up_channel" AS ENUM('call', 'whatsapp', 'sms', 'email');--> statement-breakpoint
CREATE TYPE "public"."follow_up_status" AS ENUM('pending', 'done', 'overdue', 'cancelled', 'rescheduled');--> statement-breakpoint
CREATE TYPE "public"."message_channel" AS ENUM('sms', 'rcs', 'whatsapp', 'email', 'voice_broadcast');--> statement-breakpoint
CREATE TYPE "public"."message_direction" AS ENUM('inbound', 'outbound');--> statement-breakpoint
CREATE TYPE "public"."message_status" AS ENUM('queued', 'sent', 'delivered', 'read', 'failed', 'bounced', 'rejected', 'undelivered', 'expired');--> statement-breakpoint
CREATE TYPE "public"."template_approval_status" AS ENUM('draft', 'pending_approval', 'approved', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."campaign_schedule_type" AS ENUM('immediate', 'scheduled', 'drip');--> statement-breakpoint
CREATE TYPE "public"."campaign_status" AS ENUM('draft', 'pending_approval', 'scheduled', 'running', 'paused', 'completed', 'cancelled', 'failed');--> statement-breakpoint
CREATE TYPE "public"."import_status" AS ENUM('queued', 'processing', 'completed', 'failed');--> statement-breakpoint
CREATE TYPE "public"."job_status" AS ENUM('pending', 'claimed', 'running', 'completed', 'failed');--> statement-breakpoint
CREATE TYPE "public"."suppression_channel" AS ENUM('all', 'sms', 'whatsapp', 'email', 'voice');--> statement-breakpoint
CREATE TYPE "public"."suppression_reason" AS ENUM('dnd_registry', 'user_opt_out', 'bounce_hard', 'complaint', 'manual');--> statement-breakpoint
CREATE TABLE "teams" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(100) NOT NULL,
	"lead_id" uuid,
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY NOT NULL,
	"email" varchar(255) NOT NULL,
	"first_name" varchar(100) NOT NULL,
	"last_name" varchar(100) NOT NULL,
	"role" "user_role" DEFAULT 'caller' NOT NULL,
	"team_id" uuid,
	"phone" varchar(20),
	"avatar_url" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "companies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(255) NOT NULL,
	"normalised_name" varchar(255) NOT NULL,
	"gstin" varchar(20),
	"industry" varchar(100),
	"sub_industry" varchar(100),
	"employee_band" varchar(50),
	"annual_turnover_band" varchar(50),
	"website" varchar(255),
	"address" text,
	"city" varchar(100),
	"state" varchar(100),
	"pincode" varchar(10),
	"category" "company_category" DEFAULT 'buyer' NOT NULL,
	"product_categories" text[],
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contacts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contact_type" "contact_type" DEFAULT 'unknown' NOT NULL,
	"first_name" varchar(100) NOT NULL,
	"last_name" varchar(100) DEFAULT '' NOT NULL,
	"salutation" varchar(20),
	"designation" varchar(150),
	"company_id" uuid,
	"primary_phone" varchar(25) NOT NULL,
	"alternate_phones" jsonb DEFAULT '[]'::jsonb,
	"primary_email" varchar(255),
	"alternate_emails" jsonb DEFAULT '[]'::jsonb,
	"whatsapp_number" varchar(25),
	"city" varchar(100),
	"state" varchar(100),
	"country" varchar(100) DEFAULT 'India' NOT NULL,
	"pincode" varchar(10),
	"source" varchar(100) DEFAULT 'manual' NOT NULL,
	"source_detail" text,
	"owner_id" uuid,
	"lifecycle_stage" varchar(50) DEFAULT 'lead' NOT NULL,
	"lead_score" integer DEFAULT 0 NOT NULL,
	"tags" text[] DEFAULT ARRAY[]::text[] NOT NULL,
	"custom_fields" jsonb DEFAULT '{}'::jsonb,
	"is_dnd" boolean DEFAULT false NOT NULL,
	"phone_valid" boolean DEFAULT true NOT NULL,
	"email_valid" boolean DEFAULT true NOT NULL,
	"last_contacted_at" timestamp with time zone,
	"next_action_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "platform_status" (
	"contact_id" uuid PRIMARY KEY NOT NULL,
	"registered_as" "registered_as" DEFAULT 'none' NOT NULL,
	"registered_at" timestamp with time zone,
	"registration_source" varchar(100),
	"has_raised_rfq" boolean DEFAULT false NOT NULL,
	"rfq_count" integer DEFAULT 0 NOT NULL,
	"first_rfq_at" timestamp with time zone,
	"last_rfq_at" timestamp with time zone,
	"has_quoted" boolean DEFAULT false NOT NULL,
	"quote_count" integer DEFAULT 0 NOT NULL,
	"has_transacted" boolean DEFAULT false NOT NULL,
	"credits_purchased" integer DEFAULT 0 NOT NULL,
	"subscription_status" varchar(50),
	"blocker_reason" varchar(100),
	"blocker_reason_detail" text,
	"interest_level" "interest_level" DEFAULT 'cold' NOT NULL,
	"products_they_buy" text,
	"products_they_sell" text,
	"verified_by" uuid,
	"verified_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "call_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contact_id" uuid NOT NULL,
	"caller_id" uuid NOT NULL,
	"direction" "call_direction" DEFAULT 'outbound' NOT NULL,
	"provider_call_id" varchar(150),
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"answered_at" timestamp with time zone,
	"ended_at" timestamp with time zone,
	"duration_seconds" integer DEFAULT 0 NOT NULL,
	"talk_time_seconds" integer DEFAULT 0 NOT NULL,
	"status" "call_status" DEFAULT 'connected' NOT NULL,
	"disposition_id" uuid,
	"sub_disposition" varchar(100),
	"notes" text,
	"recording_url" text,
	"recording_duration" integer,
	"sentiment" varchar(20),
	"follow_up_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "dispositions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(100) NOT NULL,
	"category" varchar(100) NOT NULL,
	"is_positive" boolean DEFAULT false NOT NULL,
	"requires_follow_up" boolean DEFAULT false NOT NULL,
	"requires_note" boolean DEFAULT false NOT NULL,
	"next_stage" varchar(50),
	"sort_order" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dispositions_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "follow_ups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contact_id" uuid NOT NULL,
	"assigned_to" uuid NOT NULL,
	"due_at" timestamp with time zone NOT NULL,
	"channel" "follow_up_channel" DEFAULT 'call' NOT NULL,
	"purpose" varchar(255) NOT NULL,
	"notes" text,
	"status" "follow_up_status" DEFAULT 'pending' NOT NULL,
	"completed_at" timestamp with time zone,
	"outcome" text,
	"reschedule_count" integer DEFAULT 0 NOT NULL,
	"created_from_call_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "message_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"message_id" uuid NOT NULL,
	"event_type" varchar(50) NOT NULL,
	"raw_payload" jsonb NOT NULL,
	"provider_timestamp" timestamp with time zone,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contact_id" uuid NOT NULL,
	"channel" "message_channel" NOT NULL,
	"direction" "message_direction" DEFAULT 'outbound' NOT NULL,
	"campaign_id" uuid,
	"template_id" uuid,
	"provider" varchar(50) DEFAULT 'ics' NOT NULL,
	"provider_message_id" varchar(150),
	"from_identity" varchar(100),
	"to_address" varchar(255) NOT NULL,
	"body_rendered" text NOT NULL,
	"variables" jsonb DEFAULT '{}'::jsonb,
	"status" "message_status" DEFAULT 'queued' NOT NULL,
	"status_detail" text,
	"error_code" varchar(50),
	"error_message" text,
	"cost" numeric(10, 4),
	"queued_at" timestamp with time zone DEFAULT now() NOT NULL,
	"sent_at" timestamp with time zone,
	"delivered_at" timestamp with time zone,
	"read_at" timestamp with time zone,
	"failed_at" timestamp with time zone,
	"clicked_at" timestamp with time zone,
	"replied_at" timestamp with time zone,
	"retry_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"channel" "message_channel" NOT NULL,
	"name" varchar(150) NOT NULL,
	"category" varchar(100) NOT NULL,
	"subject" varchar(255),
	"body" text NOT NULL,
	"variables" jsonb DEFAULT '{}'::jsonb,
	"dlt_template_id" varchar(100),
	"dlt_header" varchar(20),
	"whatsapp_template_name" varchar(150),
	"approval_status" "template_approval_status" DEFAULT 'draft' NOT NULL,
	"language" varchar(10) DEFAULT 'en' NOT NULL,
	"created_by" uuid,
	"version" integer DEFAULT 1 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "campaigns" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(150) NOT NULL,
	"objective" text,
	"channels" text[] NOT NULL,
	"segment_id" uuid,
	"template_id" uuid,
	"schedule_type" "campaign_schedule_type" DEFAULT 'immediate' NOT NULL,
	"scheduled_at" timestamp with time zone,
	"throttle_per_minute" integer DEFAULT 60 NOT NULL,
	"status" "campaign_status" DEFAULT 'draft' NOT NULL,
	"created_by" uuid,
	"approved_by" uuid,
	"stats" jsonb DEFAULT '{"totalTargeted":0,"sent":0,"delivered":0,"read":0,"failed":0,"suppressed":0,"replied":0,"rfqsAttributed":0,"registrationsAttributed":0}'::jsonb,
	"started_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "segments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(150) NOT NULL,
	"definition" jsonb NOT NULL,
	"is_dynamic" boolean DEFAULT true NOT NULL,
	"cached_count" integer DEFAULT 0 NOT NULL,
	"cached_at" timestamp with time zone,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "activity_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_id" uuid,
	"actor_role" varchar(50),
	"entity_type" varchar(50) NOT NULL,
	"entity_id" varchar(100),
	"action" varchar(100) NOT NULL,
	"before_data" jsonb,
	"after_data" jsonb,
	"source" varchar(50) DEFAULT 'ui' NOT NULL,
	"ip_address" varchar(45),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contact_assignments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contact_id" uuid NOT NULL,
	"previous_owner_id" uuid,
	"new_owner_id" uuid NOT NULL,
	"assigned_by" uuid NOT NULL,
	"reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "import_batches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"filename" varchar(255) NOT NULL,
	"storage_path" text NOT NULL,
	"uploaded_by" uuid NOT NULL,
	"mapping" jsonb NOT NULL,
	"total_rows" integer DEFAULT 0 NOT NULL,
	"processed" integer DEFAULT 0 NOT NULL,
	"created_count" integer DEFAULT 0 NOT NULL,
	"updated_count" integer DEFAULT 0 NOT NULL,
	"skipped_duplicate" integer DEFAULT 0 NOT NULL,
	"failed_count" integer DEFAULT 0 NOT NULL,
	"status" "import_status" DEFAULT 'queued' NOT NULL,
	"error_report_path" text,
	"started_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "integration_credentials" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"provider" varchar(50) NOT NULL,
	"encrypted_payload" text NOT NULL,
	"is_valid" boolean DEFAULT false NOT NULL,
	"last_verified_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "integration_credentials_provider_unique" UNIQUE("provider")
);
--> statement-breakpoint
CREATE TABLE "jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"type" varchar(100) NOT NULL,
	"payload" jsonb NOT NULL,
	"status" "job_status" DEFAULT 'pending' NOT NULL,
	"progress" integer DEFAULT 0 NOT NULL,
	"claimed_by" varchar(100),
	"claimed_at" timestamp with time zone,
	"lease_expires_at" timestamp with time zone,
	"result" jsonb,
	"error_message" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "suppression_list" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"value" varchar(255) NOT NULL,
	"channel" "suppression_channel" DEFAULT 'all' NOT NULL,
	"reason" "suppression_reason" DEFAULT 'manual' NOT NULL,
	"added_by" uuid,
	"added_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "system_settings" (
	"key" varchar(100) PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL,
	"description" text,
	"updated_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "webhook_deliveries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"provider" varchar(50) NOT NULL,
	"event_id" varchar(150) NOT NULL,
	"payload" jsonb NOT NULL,
	"status" varchar(50) DEFAULT 'received' NOT NULL,
	"error_message" text,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contacts" ADD CONSTRAINT "contacts_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contacts" ADD CONSTRAINT "contacts_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform_status" ADD CONSTRAINT "platform_status_contact_id_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform_status" ADD CONSTRAINT "platform_status_verified_by_users_id_fk" FOREIGN KEY ("verified_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "call_logs" ADD CONSTRAINT "call_logs_contact_id_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "call_logs" ADD CONSTRAINT "call_logs_caller_id_users_id_fk" FOREIGN KEY ("caller_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "call_logs" ADD CONSTRAINT "call_logs_disposition_id_dispositions_id_fk" FOREIGN KEY ("disposition_id") REFERENCES "public"."dispositions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "call_logs" ADD CONSTRAINT "call_logs_follow_up_id_follow_ups_id_fk" FOREIGN KEY ("follow_up_id") REFERENCES "public"."follow_ups"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_contact_id_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_assigned_to_users_id_fk" FOREIGN KEY ("assigned_to") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "message_events" ADD CONSTRAINT "message_events_message_id_messages_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."messages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_contact_id_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_template_id_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."templates"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "templates" ADD CONSTRAINT "templates_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_segment_id_segments_id_fk" FOREIGN KEY ("segment_id") REFERENCES "public"."segments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_template_id_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."templates"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_approved_by_users_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "segments" ADD CONSTRAINT "segments_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contact_assignments" ADD CONSTRAINT "contact_assignments_contact_id_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contact_assignments" ADD CONSTRAINT "contact_assignments_previous_owner_id_users_id_fk" FOREIGN KEY ("previous_owner_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contact_assignments" ADD CONSTRAINT "contact_assignments_new_owner_id_users_id_fk" FOREIGN KEY ("new_owner_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contact_assignments" ADD CONSTRAINT "contact_assignments_assigned_by_users_id_fk" FOREIGN KEY ("assigned_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_batches" ADD CONSTRAINT "import_batches_uploaded_by_users_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "suppression_list" ADD CONSTRAINT "suppression_list_added_by_users_id_fk" FOREIGN KEY ("added_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "system_settings" ADD CONSTRAINT "system_settings_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_companies_normalised_name" ON "companies" USING btree ("normalised_name");--> statement-breakpoint
CREATE INDEX "idx_companies_industry" ON "companies" USING btree ("industry");--> statement-breakpoint
CREATE INDEX "idx_companies_state_city" ON "companies" USING btree ("state","city");--> statement-breakpoint
CREATE INDEX "idx_contacts_owner_next_action" ON "contacts" USING btree ("owner_id","next_action_at");--> statement-breakpoint
CREATE INDEX "idx_contacts_lifecycle_stage" ON "contacts" USING btree ("lifecycle_stage");--> statement-breakpoint
CREATE INDEX "idx_contacts_city_state" ON "contacts" USING btree ("city","state");--> statement-breakpoint
CREATE INDEX "idx_contacts_last_contacted" ON "contacts" USING btree ("last_contacted_at");--> statement-breakpoint
CREATE UNIQUE INDEX "uniq_idx_contacts_phone_active" ON "contacts" USING btree ("primary_phone") WHERE deleted_at IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "uniq_idx_contacts_email_active" ON "contacts" USING btree ("primary_email") WHERE deleted_at IS NULL AND primary_email IS NOT NULL;--> statement-breakpoint
CREATE INDEX "idx_call_logs_caller_created" ON "call_logs" USING btree ("caller_id","created_at");--> statement-breakpoint
CREATE INDEX "idx_call_logs_contact_created" ON "call_logs" USING btree ("contact_id","created_at");--> statement-breakpoint
CREATE INDEX "idx_call_logs_disposition" ON "call_logs" USING btree ("disposition_id");--> statement-breakpoint
CREATE INDEX "idx_follow_ups_assigned_status_due" ON "follow_ups" USING btree ("assigned_to","status","due_at");--> statement-breakpoint
CREATE INDEX "idx_follow_ups_contact" ON "follow_ups" USING btree ("contact_id");--> statement-breakpoint
CREATE INDEX "idx_message_events_message_received" ON "message_events" USING btree ("message_id","received_at");--> statement-breakpoint
CREATE INDEX "idx_messages_contact_created" ON "messages" USING btree ("contact_id","created_at");--> statement-breakpoint
CREATE INDEX "idx_messages_channel_status" ON "messages" USING btree ("channel","status");--> statement-breakpoint
CREATE INDEX "idx_messages_provider_msg_id" ON "messages" USING btree ("provider","provider_message_id");--> statement-breakpoint
CREATE INDEX "idx_messages_campaign" ON "messages" USING btree ("campaign_id");--> statement-breakpoint
CREATE INDEX "idx_templates_channel_active" ON "templates" USING btree ("channel","active");--> statement-breakpoint
CREATE INDEX "idx_templates_dlt_template_id" ON "templates" USING btree ("dlt_template_id");--> statement-breakpoint
CREATE INDEX "idx_campaigns_status" ON "campaigns" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_campaigns_created_by" ON "campaigns" USING btree ("created_by");--> statement-breakpoint
CREATE INDEX "idx_activity_log_actor" ON "activity_log" USING btree ("actor_id");--> statement-breakpoint
CREATE INDEX "idx_activity_log_entity" ON "activity_log" USING btree ("entity_type","entity_id");--> statement-breakpoint
CREATE INDEX "idx_activity_log_created_at" ON "activity_log" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "idx_contact_assignments_contact" ON "contact_assignments" USING btree ("contact_id");--> statement-breakpoint
CREATE INDEX "idx_contact_assignments_new_owner" ON "contact_assignments" USING btree ("new_owner_id");--> statement-breakpoint
CREATE INDEX "idx_import_batches_uploaded_by" ON "import_batches" USING btree ("uploaded_by");--> statement-breakpoint
CREATE INDEX "idx_import_batches_status" ON "import_batches" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_jobs_status_type" ON "jobs" USING btree ("status","type");--> statement-breakpoint
CREATE INDEX "idx_jobs_lease" ON "jobs" USING btree ("lease_expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "uniq_suppression_val_channel" ON "suppression_list" USING btree ("value","channel");--> statement-breakpoint
CREATE INDEX "idx_suppression_value" ON "suppression_list" USING btree ("value");--> statement-breakpoint
CREATE UNIQUE INDEX "uniq_webhook_provider_event" ON "webhook_deliveries" USING btree ("provider","event_id");--> statement-breakpoint
CREATE INDEX "idx_webhook_received_at" ON "webhook_deliveries" USING btree ("received_at");