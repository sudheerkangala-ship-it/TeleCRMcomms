import postgres from 'postgres';
import * as dotenv from 'dotenv';

if (!process.env.COLD_DATABASE_URL) {
  dotenv.config({ path: '.env.local' });
  dotenv.config();
}

const coldUrl = process.env.COLD_DATABASE_URL;

export const coldSql = coldUrl
  ? postgres(coldUrl, {
      ssl: 'require',
      max: 5,
      idle_timeout: 30,
      connect_timeout: 10,
    })
  : null;

export interface ColdVendor {
  id: string;
  company_name: string;
  phone: string;
  primary_email: string | null;
  alternate_email: string | null;
  website: string | null;
  pincode: string | null;
  city: string | null;
  state: string | null;
  category: string | null;
  status: 'pending' | 'dispatched' | 'contacted' | 'invalid';
  dispatched_at: string | null;
  created_at: string;
}
