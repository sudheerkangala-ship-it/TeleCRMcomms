import postgres from 'postgres';
import * as dotenv from 'dotenv';

if (!process.env.COLD_DATABASE_URL) {
  dotenv.config({ path: '.env.local' });
  dotenv.config();
}

export function normalizeColdDatabaseUrl(rawUrl?: string | null): string | null {
  if (!rawUrl) return null;

  try {
    const parsed = new URL(rawUrl);
    // Direct Supabase database hosts (db.<project-ref>.supabase.co:5432) are IPv6-only.
    // Automatically route through the IPv4-compatible Supabase connection pooler in ap-south-1.
    const dbMatch = parsed.hostname.match(/^db\.([a-z0-9]+)\.supabase\.co$/);
    if (dbMatch) {
      const projectRef = dbMatch[1];
      parsed.hostname = 'aws-0-ap-south-1.pooler.supabase.com';
      parsed.port = '6543';
      parsed.username = `postgres.${projectRef}`;
      if (!parsed.searchParams.has('sslmode')) {
        parsed.searchParams.set('sslmode', 'require');
      }
      return parsed.toString();
    }
  } catch {
    // If URL parsing fails, fallback to rawUrl
  }

  return rawUrl;
}

const coldUrl = normalizeColdDatabaseUrl(process.env.COLD_DATABASE_URL);

export const coldSql = coldUrl
  ? postgres(coldUrl, {
      ssl: 'require',
      max: 5,
      idle_timeout: 30,
      connect_timeout: 10,
      prepare: false,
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

export interface ColdBuyer {
  id: string;
  contact_name: string | null;
  job_title: string | null;
  company_name: string;
  email: string | null;
  phone: string | null;
  mobile: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  industry: string | null;
  status: 'pending' | 'dispatched' | 'contacted' | 'invalid';
  dispatched_at: string | null;
  created_at: string;
}

