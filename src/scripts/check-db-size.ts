import { db } from '../db';
import { sql } from 'drizzle-orm';

async function checkDbSize() {
  const result = await db.execute(sql`
    SELECT 
      pg_size_pretty(pg_database_size(current_database())) as total_db_size,
      pg_database_size(current_database()) as total_bytes
  `);
  console.log('Database Size:', result);

  const tableSizes = await db.execute(sql`
    SELECT 
      relname as table_name,
      pg_size_pretty(pg_total_relation_size(relid)) as total_size,
      pg_size_pretty(pg_relation_size(relid)) as data_size,
      pg_size_pretty(pg_total_relation_size(relid) - pg_relation_size(relid)) as index_size
    FROM pg_catalog.pg_statio_user_tables
    ORDER BY pg_total_relation_size(relid) DESC;
  `);
  console.log('Table Sizes:', tableSizes);
  process.exit(0);
}

checkDbSize().catch(err => {
  console.error(err);
  process.exit(1);
});
