import { db } from './index';
import { sql } from 'drizzle-orm';

async function migrateLeadAssignment() {
  console.log('--- Step 1: Applying Lead Assignment DDL Migrations ---');

  // 1. Create team_type enum safely
  await db.execute(sql`
    DO $$ 
    BEGIN 
      IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'team_type') THEN 
        CREATE TYPE "public"."team_type" AS ENUM('buyers', 'sellers', 'interns', 'general'); 
      END IF; 
    END $$;
  `);
  console.log('Checked / Created team_type enum.');

  // 2. Add team_type column to teams table
  await db.execute(sql`
    ALTER TABLE "teams" ADD COLUMN IF NOT EXISTS "team_type" "team_type" DEFAULT 'general' NOT NULL;
  `);
  console.log('Checked / Added team_type column to teams.');

  // 3. Add round_robin_enabled and sub_queue to users table
  await db.execute(sql`
    ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "round_robin_enabled" boolean DEFAULT true NOT NULL;
  `);
  await db.execute(sql`
    ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "sub_queue" varchar(50);
  `);
  console.log('Checked / Added round_robin_enabled and sub_queue to users.');

  // 4. Add subscription fields to platform_status table
  await db.execute(sql`
    ALTER TABLE "platform_status" ADD COLUMN IF NOT EXISTS "subscription_amount" integer DEFAULT 7500;
  `);
  await db.execute(sql`
    ALTER TABLE "platform_status" ADD COLUMN IF NOT EXISTS "subscription_start_date" timestamp with time zone;
  `);
  await db.execute(sql`
    ALTER TABLE "platform_status" ADD COLUMN IF NOT EXISTS "subscription_end_date" timestamp with time zone;
  `);
  await db.execute(sql`
    ALTER TABLE "platform_status" ADD COLUMN IF NOT EXISTS "subscription_closed_by" uuid REFERENCES "public"."users"("id") ON DELETE SET NULL;
  `);
  console.log('Checked / Added subscription tracking columns to platform_status.');

  // 5. Ensure the 3 Core Teams Exist in teams table
  console.log('\n--- Step 2: Ensuring Core Teams Exist ---');
  const coreTeams = [
    {
      name: "Reshma's Team",
      teamType: 'buyers' as const,
      description: 'Handles unregistered buyer acquisition and first RFQ generation.',
    },
    {
      name: "Govardhan's Team",
      teamType: 'sellers' as const,
      description: 'Handles seller onboarding & quotations, plus active registered buyers.',
    },
    {
      name: 'Intern Team',
      teamType: 'interns' as const,
      description: 'Intern squads managing seller subscriptions across 3 dedicated sub-queues.',
    },
  ];

  for (const t of coreTeams) {
    await db.execute(sql`
      INSERT INTO "teams" ("id", "name", "team_type", "description", "created_at", "updated_at")
      VALUES (gen_random_uuid(), ${t.name}, ${t.teamType}, ${t.description}, NOW(), NOW())
      ON CONFLICT DO NOTHING;
    `);

    // In case team already existed with matching name, ensure its team_type is set
    await db.execute(sql`
      UPDATE "teams" 
      SET "team_type" = ${t.teamType}
      WHERE "name" ILIKE ${'%' + t.name.split(' ')[0] + '%'} AND "team_type" = 'general';
    `);
  }
  console.log('Core teams verified.');

  console.log('\nLead Assignment Database Migration complete! 🎉');
  process.exit(0);
}

migrateLeadAssignment().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
