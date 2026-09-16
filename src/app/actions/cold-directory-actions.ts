'use server';

import { coldSql, ColdVendor } from '@/lib/db/cold-db';
import { db } from '@/db';
import { users, companies, contacts } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { normalizeCompanyName } from '@/lib/ingest/normalizer';
import { revalidatePath } from 'next/cache';
import postgres from 'postgres';

export interface ColdVendorFilter {
  page?: number;
  limit?: number;
  search?: string;
  state?: string;
  category?: string;
  status?: string;
}

export interface ColdDirectoryStats {
  totalCount: number;
  pendingCount: number;
  dispatchedCount: number;
  convertedCount: number;
  topStates: Array<{ state: string; count: number }>;
  topCategories: Array<{ category: string; count: number }>;
}

export async function getColdVendorsAction(params: ColdVendorFilter = {}) {
  if (!coldSql) {
    return {
      items: [],
      totalCount: 0,
      page: 1,
      limit: 50,
      totalPages: 1,
      error: 'COLD_DATABASE_URL is not configured.',
    };
  }

  const page = Math.max(1, params.page || 1);
  const limit = Math.min(100, Math.max(10, params.limit || 50));
  const offset = (page - 1) * limit;

  const rawSearch = params.search ? params.search.trim() : null;
  const search = rawSearch ? `%${rawSearch.toLowerCase()}%` : null;
  const digitsOnly = rawSearch ? rawSearch.replace(/\D/g, '') : '';
  const phoneSearch = digitsOnly.length >= 4 ? `%${digitsOnly}%` : null;
  const state = params.state && params.state !== 'all' ? params.state : null;
  const category = params.category && params.category !== 'all' ? params.category : null;
  const status = params.status && params.status !== 'all' ? params.status : null;

  try {
    // Dynamic query building
    let whereClause = coldSql`WHERE 1=1`;
    if (search) {
      if (phoneSearch) {
        whereClause = coldSql`${whereClause} AND (
          LOWER(company_name) LIKE ${search} 
          OR phone LIKE ${search} 
          OR phone LIKE ${phoneSearch}
          OR LOWER(city) LIKE ${search} 
          OR LOWER(primary_email) LIKE ${search}
        )`;
      } else {
        whereClause = coldSql`${whereClause} AND (
          LOWER(company_name) LIKE ${search} 
          OR phone LIKE ${search} 
          OR LOWER(city) LIKE ${search} 
          OR LOWER(primary_email) LIKE ${search}
        )`;
      }
    }
    if (state) {
      whereClause = coldSql`${whereClause} AND state = ${state}`;
    }
    if (category) {
      whereClause = coldSql`${whereClause} AND category = ${category}`;
    }
    if (status) {
      whereClause = coldSql`${whereClause} AND status = ${status}`;
    }

    const [countResult, items] = await Promise.all([
      coldSql`SELECT count(*) as count FROM cold_vendors ${whereClause};`,
      coldSql<ColdVendor[]>`
        SELECT * 
        FROM cold_vendors 
        ${whereClause} 
        ORDER BY created_at ASC 
        LIMIT ${limit} OFFSET ${offset};
      `,
    ]);

    const totalCount = parseInt(countResult[0]?.count || '0', 10);
    const totalPages = Math.ceil(totalCount / limit) || 1;

    return {
      items: items.map((item) => ({
        id: item.id,
        companyName: item.company_name,
        phone: item.phone,
        primaryEmail: item.primary_email,
        alternateEmail: item.alternate_email,
        website: item.website,
        pincode: item.pincode,
        city: item.city,
        state: item.state,
        category: item.category,
        status: item.status,
        dispatchedAt: item.dispatched_at,
        createdAt: item.created_at,
      })),
      totalCount,
      page,
      limit,
      totalPages,
    };
  } catch (error) {
    console.error('Error fetching cold vendors from Supabase:', error);
    return {
      items: [],
      totalCount: 0,
      page: 1,
      limit: 50,
      totalPages: 1,
      error: 'Failed to fetch directory from Supabase.',
    };
  }
}

export async function getColdDirectoryStatsAction(): Promise<ColdDirectoryStats> {
  if (!coldSql) {
    return {
      totalCount: 0,
      pendingCount: 0,
      dispatchedCount: 0,
      convertedCount: 0,
      topStates: [],
      topCategories: [],
    };
  }

  try {
    const [counts, states, categories] = await Promise.all([
      coldSql`
        SELECT 
          count(*) as total,
          count(*) FILTER (WHERE status = 'pending') as pending,
          count(*) FILTER (WHERE status = 'dispatched') as dispatched,
          count(*) FILTER (WHERE status = 'converted_registered') as converted
        FROM cold_vendors;
      `,
      coldSql<Array<{ state: string; count: string }>>`
        SELECT state, count(*) as count 
        FROM cold_vendors 
        WHERE state IS NOT NULL 
        GROUP BY state 
        ORDER BY count(*) DESC 
        LIMIT 10;
      `,
      coldSql<Array<{ category: string; count: string }>>`
        SELECT category, count(*) as count 
        FROM cold_vendors 
        WHERE category IS NOT NULL 
        GROUP BY category 
        ORDER BY count(*) DESC 
        LIMIT 10;
      `,
    ]);

    return {
      totalCount: parseInt(counts[0]?.total || '0', 10),
      pendingCount: parseInt(counts[0]?.pending || '0', 10),
      dispatchedCount: parseInt(counts[0]?.dispatched || '0', 10),
      convertedCount: parseInt(counts[0]?.converted || '0', 10),
      topStates: states.map((s) => ({ state: s.state, count: parseInt(s.count, 10) })),
      topCategories: categories.map((c) => ({ category: c.category, count: parseInt(c.count, 10) })),
    };
  } catch (error) {
    console.error('Error fetching stats:', error);
    return {
      totalCount: 0,
      pendingCount: 0,
      dispatchedCount: 0,
      convertedCount: 0,
      topStates: [],
      topCategories: [],
    };
  }
}

export async function dispatchColdLeadsAction(params: {
  leadIds?: string[];
  limit?: number;
  state?: string;
  category?: string;
}) {
  if (!coldSql) {
    return { success: false, error: 'COLD_DATABASE_URL is not configured.' };
  }

  try {
    // 1. Fetch leads to dispatch
    let leadsToDispatch: ColdVendor[] = [];

    if (params.leadIds && params.leadIds.length > 0) {
      leadsToDispatch = await coldSql<ColdVendor[]>`
        SELECT * FROM cold_vendors 
        WHERE id = ANY(${params.leadIds}) AND status = 'pending'
        LIMIT 5000;
      `;
    } else {
      const batchSize = Math.min(Math.max(params.limit || 500, 50), 5000);
      let filterClause = coldSql`WHERE status = 'pending'`;
      if (params.state && params.state !== 'all') {
        filterClause = coldSql`${filterClause} AND state = ${params.state}`;
      }
      if (params.category && params.category !== 'all') {
        filterClause = coldSql`${filterClause} AND category = ${params.category}`;
      }

      leadsToDispatch = await coldSql<ColdVendor[]>`
        SELECT * FROM cold_vendors 
        ${filterClause}
        ORDER BY created_at ASC 
        LIMIT ${batchSize};
      `;
    }

    if (leadsToDispatch.length === 0) {
      return { success: false, error: 'No matching pending cold leads found to dispatch.' };
    }

    // 2. Resolve default owner (Govardhan Team Lead) in Neon
    const [govardhanUser] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, 'govardhan@procucev.com'))
      .limit(1);

    const ownerId = govardhanUser?.id || null;

    // 3. Insert into Neon
    const neonPg = postgres(process.env.DATABASE_URL!, { ssl: 'require', max: 2 });

    const companyRows = leadsToDispatch.map((l) => ({
      name: l.company_name,
      normalised_name: normalizeCompanyName(l.company_name).slice(0, 255),
      city: l.city,
      state: l.state,
      pincode: l.pincode,
      category: 'seller',
      website: l.website,
    }));

    const insertedCompanies = await neonPg`
      INSERT INTO companies ${neonPg(companyRows, 'name', 'normalised_name', 'city', 'state', 'pincode', 'category', 'website')}
      RETURNING id, normalised_name;
    `;

    const compMap = new Map<string, string>();
    for (const c of insertedCompanies) {
      compMap.set(c.normalised_name, c.id);
    }

    const contactRows = leadsToDispatch.map((l) => {
      const norm = normalizeCompanyName(l.company_name).slice(0, 255);
      const compId = compMap.get(norm) || null;
      return {
        contact_type: 'seller',
        first_name: l.company_name.slice(0, 100),
        last_name: '',
        primary_phone: l.phone,
        primary_email: l.primary_email,
        company_id: compId,
        city: l.city,
        state: l.state,
        pincode: l.pincode,
        source: 'cold_database',
        source_detail: 'supabase_live_dispatch',
        owner_id: ownerId,
        lifecycle_stage: 'lead',
        tags: ['cold_db_seller', 'subteam_2_cold_db_sellers'],
        custom_fields: JSON.stringify({ category: l.category }),
      };
    });

    await neonPg`
      INSERT INTO contacts ${neonPg(
        contactRows,
        'contact_type',
        'first_name',
        'last_name',
        'primary_phone',
        'primary_email',
        'company_id',
        'city',
        'state',
        'pincode',
        'source',
        'source_detail',
        'owner_id',
        'lifecycle_stage',
        'tags',
        'custom_fields'
      )}
      ON CONFLICT (primary_phone) WHERE deleted_at IS NULL DO NOTHING;
    `;

    // 4. Mark dispatched in Supabase
    const dispatchedIds = leadsToDispatch.map((l) => l.id);
    await coldSql`
      UPDATE cold_vendors 
      SET status = 'dispatched', dispatched_at = now() 
      WHERE id = ANY(${dispatchedIds});
    `;

    await neonPg.end();

    revalidatePath('/contacts');
    revalidatePath('/directory');
    revalidatePath('/calling');

    return {
      success: true,
      dispatchedCount: leadsToDispatch.length,
    };
  } catch (error) {
    console.error('Error dispatching leads to Neon:', error);
    return { success: false, error: 'Failed to dispatch leads to live queue.' };
  }
}
