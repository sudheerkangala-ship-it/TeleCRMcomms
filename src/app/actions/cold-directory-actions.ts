'use server';

import { coldSql, ColdVendor, ColdBuyer } from '@/lib/db/cold-db';
import { db } from '@/db';
import { users } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { normalizeCompanyName } from '@/lib/ingest/normalizer';
import { revalidatePath } from 'next/cache';
import postgres from 'postgres';

function safeRevalidatePath(path: string) {
  try {
    revalidatePath(path);
  } catch {
    // ignore outside Next.js request context
  }
}



export interface ColdVendorFilter {
  page?: number;
  limit?: number;
  search?: string;
  state?: string;
  category?: string;
  status?: string;
}

export interface ColdBuyerFilter {
  page?: number;
  limit?: number;
  search?: string;
  state?: string;
  industry?: string;
  status?: string;
}

export interface ColdDirectoryStats {
  totalCount: number;
  pendingCount: number;
  dispatchedCount: number;
  shiftedCount: number;
  topStates: Array<{ state: string; count: number }>;
  topCategories: Array<{ category: string; count: number }>;
}

export interface ColdBuyerItem {
  id: string;
  contactName: string | null;
  jobTitle: string | null;
  companyName: string;
  email: string | null;
  phone: string | null;
  mobile: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  industry: string | null;
  status: string;
  dispatchedAt: string | null;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// 1. GET COLD VENDORS (UNREGISTERED SELLERS)
// ---------------------------------------------------------------------------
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
    } else {
      // By default, exclude shifted records from the primary view unless explicitly filtered
      whereClause = coldSql`${whereClause} AND status != 'shifted'`;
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

// ---------------------------------------------------------------------------
// 2. GET COLD BUYERS (UNREGISTERED BUYERS)
// ---------------------------------------------------------------------------
export async function getColdBuyersAction(params: ColdBuyerFilter = {}) {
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
  const industry = params.industry && params.industry !== 'all' ? params.industry : null;
  const status = params.status && params.status !== 'all' ? params.status : null;

  try {
    let whereClause = coldSql`WHERE 1=1`;
    if (search) {
      if (phoneSearch) {
        whereClause = coldSql`${whereClause} AND (
          LOWER(company_name) LIKE ${search} 
          OR LOWER(contact_name) LIKE ${search}
          OR LOWER(job_title) LIKE ${search}
          OR phone LIKE ${search} 
          OR phone LIKE ${phoneSearch}
          OR mobile LIKE ${phoneSearch}
          OR LOWER(city) LIKE ${search} 
          OR LOWER(email) LIKE ${search}
        )`;
      } else {
        whereClause = coldSql`${whereClause} AND (
          LOWER(company_name) LIKE ${search} 
          OR LOWER(contact_name) LIKE ${search}
          OR LOWER(job_title) LIKE ${search}
          OR phone LIKE ${search} 
          OR mobile LIKE ${search}
          OR LOWER(city) LIKE ${search} 
          OR LOWER(email) LIKE ${search}
        )`;
      }
    }
    if (state) {
      whereClause = coldSql`${whereClause} AND state = ${state}`;
    }
    if (industry) {
      whereClause = coldSql`${whereClause} AND industry = ${industry}`;
    }
    if (status) {
      whereClause = coldSql`${whereClause} AND status = ${status}`;
    } else {
      // By default exclude shifted records
      whereClause = coldSql`${whereClause} AND status != 'shifted'`;
    }

    const [countResult, items] = await Promise.all([
      coldSql`SELECT count(*) as count FROM cold_buyers ${whereClause};`,
      coldSql<ColdBuyer[]>`
        SELECT * 
        FROM cold_buyers 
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
        contactName: item.contact_name,
        jobTitle: item.job_title,
        companyName: item.company_name,
        email: item.email,
        phone: item.phone,
        mobile: item.mobile,
        city: item.city,
        state: item.state,
        country: item.country,
        industry: item.industry,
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
    console.error('Error fetching cold buyers from Supabase:', error);
    return {
      items: [],
      totalCount: 0,
      page: 1,
      limit: 50,
      totalPages: 1,
      error: 'Failed to fetch buyers directory from Supabase.',
    };
  }
}

// ---------------------------------------------------------------------------
// 3. STATS ACTIONS (VENDORS & BUYERS)
// ---------------------------------------------------------------------------
export async function getColdDirectoryStatsAction(tab: 'vendors' | 'buyers' = 'vendors'): Promise<ColdDirectoryStats> {
  if (!coldSql) {
    return {
      totalCount: 0,
      pendingCount: 0,
      dispatchedCount: 0,
      shiftedCount: 0,
      topStates: [],
      topCategories: [],
    };
  }

  try {
    if (tab === 'buyers') {
      const [counts, states, industries] = await Promise.all([
        coldSql`
          SELECT 
            count(*) as total,
            count(*) FILTER (WHERE status = 'pending') as pending,
            count(*) FILTER (WHERE status = 'dispatched') as dispatched,
            count(*) FILTER (WHERE status = 'shifted') as shifted
          FROM cold_buyers;
        `,
        coldSql<Array<{ state: string; count: string }>>`
          SELECT state, count(*) as count 
          FROM cold_buyers 
          WHERE state IS NOT NULL 
          GROUP BY state 
          ORDER BY count(*) DESC 
          LIMIT 10;
        `,
        coldSql<Array<{ industry: string; count: string }>>`
          SELECT industry, count(*) as count 
          FROM cold_buyers 
          WHERE industry IS NOT NULL 
          GROUP BY industry 
          ORDER BY count(*) DESC 
          LIMIT 10;
        `,
      ]);

      return {
        totalCount: parseInt(counts[0]?.total || '0', 10),
        pendingCount: parseInt(counts[0]?.pending || '0', 10),
        dispatchedCount: parseInt(counts[0]?.dispatched || '0', 10),
        shiftedCount: parseInt(counts[0]?.shifted || '0', 10),
        topStates: states.map((s) => ({ state: s.state, count: parseInt(s.count, 10) })),
        topCategories: industries.map((i) => ({ category: i.industry, count: parseInt(i.count, 10) })),
      };
    }

    // Vendors stats
    const [counts, states, categories] = await Promise.all([
      coldSql`
        SELECT 
          count(*) as total,
          count(*) FILTER (WHERE status = 'pending') as pending,
          count(*) FILTER (WHERE status = 'dispatched') as dispatched,
          count(*) FILTER (WHERE status = 'shifted') as shifted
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
      shiftedCount: parseInt(counts[0]?.shifted || '0', 10),
      topStates: states.map((s) => ({ state: s.state, count: parseInt(s.count, 10) })),
      topCategories: categories.map((c) => ({ category: c.category, count: parseInt(c.count, 10) })),
    };
  } catch (error) {
    console.error('Error fetching stats:', error);
    return {
      totalCount: 0,
      pendingCount: 0,
      dispatchedCount: 0,
      shiftedCount: 0,
      topStates: [],
      topCategories: [],
    };
  }
}

// ---------------------------------------------------------------------------
// 4. INTER-DIRECTORY SHIFTING (OPTION A: MOVE)
// ---------------------------------------------------------------------------
export async function shiftColdLeadAction(params: {
  id: string;
  sourceType: 'vendor' | 'buyer';
}) {
  if (!coldSql) {
    return { success: false, error: 'COLD_DATABASE_URL is not configured.' };
  }

  try {
    if (params.sourceType === 'buyer') {
      // 1. Shift Buyer -> Seller (Vendor)
      const buyers = await coldSql<ColdBuyer[]>`
        SELECT * FROM cold_buyers WHERE id = ${params.id} LIMIT 1;
      `;
      if (buyers.length === 0) {
        return { success: false, error: 'Buyer record not found.' };
      }
      const b = buyers[0];
      const targetPhone = b.phone || b.mobile || `+910000${Math.floor(100000 + Math.random() * 900000)}`;

      // Insert into cold_vendors
      await coldSql`
        INSERT INTO cold_vendors (
          company_name, phone, primary_email, city, state, category, status
        ) VALUES (
          ${b.company_name},
          ${targetPhone},
          ${b.email},
          ${b.city},
          ${b.state},
          ${b.industry || 'General'},
          'pending'
        )
        ON CONFLICT (phone) DO UPDATE 
        SET status = 'pending', company_name = EXCLUDED.company_name;
      `;

      // Update source status to 'shifted'
      await coldSql`
        UPDATE cold_buyers 
        SET status = 'shifted' 
        WHERE id = ${params.id};
      `;

      safeRevalidatePath('/directory');
      return { success: true, message: `Successfully moved "${b.company_name}" to Sellers Directory.` };
    } else {
      // 2. Shift Seller (Vendor) -> Buyer
      const vendors = await coldSql<ColdVendor[]>`
        SELECT * FROM cold_vendors WHERE id = ${params.id} LIMIT 1;
      `;
      if (vendors.length === 0) {
        return { success: false, error: 'Vendor record not found.' };
      }
      const v = vendors[0];

      // Insert into cold_buyers
      await coldSql`
        INSERT INTO cold_buyers (
          company_name, contact_name, job_title, email, phone, city, state, country, industry, status
        ) VALUES (
          ${v.company_name},
          'Procurement / Primary Contact',
          'Procurement Lead',
          ${v.primary_email || v.alternate_email || null},
          ${v.phone},
          ${v.city},
          ${v.state},
          'India',
          ${v.category || 'General'},
          'pending'
        )
        ON CONFLICT (email) WHERE email IS NOT NULL DO NOTHING;
      `;

      // Update source status to 'shifted'
      await coldSql`
        UPDATE cold_vendors 
        SET status = 'shifted' 
        WHERE id = ${params.id};
      `;

      safeRevalidatePath('/directory');
      return { success: true, message: `Successfully moved "${v.company_name}" to Buyers Directory.` };
    }
  } catch (error: unknown) {
    console.error('Error shifting lead:', error);
    const message = error instanceof Error ? error.message : 'Failed to shift record across directories.';
    return { success: false, error: message };
  }
}

export async function bulkShiftColdLeadsAction(params: {
  ids: string[];
  sourceType: 'vendor' | 'buyer';
}) {
  if (!coldSql) {
    return { success: false, error: 'COLD_DATABASE_URL is not configured.' };
  }

  if (!params.ids || params.ids.length === 0) {
    return { success: false, error: 'No records selected to shift.' };
  }

  try {
    let shiftedCount = 0;
    for (const id of params.ids) {
      const res = await shiftColdLeadAction({ id, sourceType: params.sourceType });
      if (res.success) shiftedCount++;
    }

    safeRevalidatePath('/directory');
    return {
      success: true,
      shiftedCount,
      message: `Successfully shifted ${shiftedCount} records to the ${params.sourceType === 'buyer' ? 'Sellers' : 'Buyers'} directory.`,
    };
  } catch (error: unknown) {
    console.error('Error in bulk shift:', error);
    return { success: false, error: 'Failed to complete bulk shift.' };
  }
}

// ---------------------------------------------------------------------------
// 5. CRM REGISTRATION / DISPATCH (COLD -> HOT CRM)
// ---------------------------------------------------------------------------
export async function dispatchColdLeadsAction(params: {
  leadIds?: string[];
  sourceType?: 'vendor' | 'buyer';
  targetRole?: 'buyer' | 'seller' | 'both';
  teamId?: string;
  limit?: number;
  state?: string;
  category?: string;
  industry?: string;
}) {
  if (!coldSql) {
    return { success: false, error: 'COLD_DATABASE_URL is not configured.' };
  }

  const sourceType = params.sourceType || 'vendor';
  const targetRole = params.targetRole || (sourceType === 'buyer' ? 'buyer' : 'seller');

  let neonPg: ReturnType<typeof postgres> | null = null;

  try {
    // 1. Fetch leads to dispatch from Supabase
    let rawVendors: ColdVendor[] = [];
    let rawBuyers: ColdBuyer[] = [];

    if (sourceType === 'buyer') {
      if (params.leadIds && params.leadIds.length > 0) {
        rawBuyers = await coldSql<ColdBuyer[]>`
          SELECT * FROM cold_buyers 
          WHERE id = ANY(${params.leadIds}) AND status = 'pending'
          LIMIT 5000;
        `;
      } else {
        const batchSize = Math.min(Math.max(params.limit || 500, 50), 5000);
        let filterClause = coldSql`WHERE status = 'pending'`;
        if (params.state && params.state !== 'all') {
          filterClause = coldSql`${filterClause} AND state = ${params.state}`;
        }
        if (params.industry && params.industry !== 'all') {
          filterClause = coldSql`${filterClause} AND industry = ${params.industry}`;
        }
        rawBuyers = await coldSql<ColdBuyer[]>`
          SELECT * FROM cold_buyers 
          ${filterClause}
          ORDER BY created_at ASC 
          LIMIT ${batchSize};
        `;
      }
    } else {
      if (params.leadIds && params.leadIds.length > 0) {
        rawVendors = await coldSql<ColdVendor[]>`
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
        rawVendors = await coldSql<ColdVendor[]>`
          SELECT * FROM cold_vendors 
          ${filterClause}
          ORDER BY created_at ASC 
          LIMIT ${batchSize};
        `;
      }
    }

    const totalCount = sourceType === 'buyer' ? rawBuyers.length : rawVendors.length;
    if (totalCount === 0) {
      return { success: false, error: 'No matching pending cold leads found to dispatch.' };
    }

    // 2. Resolve default owner (Govardhan Team Lead) in Neon
    const [govardhanUser] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, 'govardhan@procucev.com'))
      .limit(1);

    const ownerId = govardhanUser?.id || null;

    // 3. Connect to Neon
    neonPg = postgres(process.env.DATABASE_URL!, { ssl: 'require', max: 2 });

    // Normalize companies to insert
    const companyRows = sourceType === 'buyer'
      ? rawBuyers.map((b) => ({
          name: b.company_name,
          normalised_name: normalizeCompanyName(b.company_name).slice(0, 255),
          city: b.city,
          state: b.state,
          industry: b.industry,
          category: targetRole === 'seller' ? 'seller' : (targetRole === 'both' ? 'both' : 'buyer'),
        }))
      : rawVendors.map((v) => ({
          name: v.company_name,
          normalised_name: normalizeCompanyName(v.company_name).slice(0, 255),
          city: v.city,
          state: v.state,
          pincode: v.pincode,
          industry: v.category,
          category: targetRole === 'buyer' ? 'buyer' : (targetRole === 'both' ? 'both' : 'seller'),
          website: v.website,
        }));

    const insertedCompanies = await neonPg`
      INSERT INTO companies ${neonPg(companyRows, 'name', 'normalised_name', 'city', 'state', 'industry', 'category')}
      ON CONFLICT DO NOTHING
      RETURNING id, normalised_name;
    `;

    const compMap = new Map<string, string>();
    for (const c of insertedCompanies) {
      compMap.set(c.normalised_name, c.id);
    }

    // Prepare contact rows
    const now = new Date();
    const contactRows = sourceType === 'buyer'
      ? rawBuyers.map((b) => {
          const norm = normalizeCompanyName(b.company_name).slice(0, 255);
          const compId = compMap.get(norm) || null;
          const phone = b.phone || b.mobile || '+910000000000';
          return {
            contact_type: targetRole,
            first_name: (b.contact_name || b.company_name).slice(0, 100),
            last_name: '',
            designation: b.job_title?.slice(0, 150) || null,
            primary_phone: phone,
            primary_email: b.email,
            company_id: compId,
            city: b.city,
            state: b.state,
            source: 'cold_database',
            source_detail: 'supabase_buyer_dispatch',
            owner_id: ownerId,
            lifecycle_stage: 'lead',
            tags: ['cold_db_buyer', `registered_${targetRole}`],
            custom_fields: JSON.stringify({ industry: b.industry, original_role: 'buyer' }),
          };
        })
      : rawVendors.map((v) => {
          const norm = normalizeCompanyName(v.company_name).slice(0, 255);
          const compId = compMap.get(norm) || null;
          return {
            contact_type: targetRole,
            first_name: v.company_name.slice(0, 100),
            last_name: '',
            designation: 'Vendor Contact',
            primary_phone: v.phone,
            primary_email: v.primary_email,
            company_id: compId,
            city: v.city,
            state: v.state,
            pincode: v.pincode,
            source: 'cold_database',
            source_detail: 'supabase_vendor_dispatch',
            owner_id: ownerId,
            lifecycle_stage: 'lead',
            tags: ['cold_db_seller', `registered_${targetRole}`],
            custom_fields: JSON.stringify({ category: v.category, original_role: 'seller' }),
          };
        });

    // Insert contacts with smart conflict upgrade (if phone exists and has different role -> upgrade to 'both')
    const insertedContacts = await neonPg`
      INSERT INTO contacts ${neonPg(
        contactRows,
        'contact_type',
        'first_name',
        'last_name',
        'designation',
        'primary_phone',
        'primary_email',
        'company_id',
        'city',
        'state',
        'source',
        'source_detail',
        'owner_id',
        'lifecycle_stage',
        'tags',
        'custom_fields'
      )}
      ON CONFLICT (primary_phone) WHERE deleted_at IS NULL DO UPDATE
      SET 
        contact_type = CASE 
          WHEN contacts.contact_type != EXCLUDED.contact_type THEN 'both'::contact_type
          ELSE contacts.contact_type 
        END,
        updated_at = now()
      RETURNING id, contact_type;
    `;

    // Ensure platform_status reflects today's registration date & role
    if (insertedContacts.length > 0) {
      const statusRows = insertedContacts.map((c) => ({
        contact_id: c.id,
        registered_as: c.contact_type,
        registered_at: now,
        registration_source: `cold_directory_${sourceType}_dispatch`,
      }));

      await neonPg`
        INSERT INTO platform_status ${neonPg(statusRows, 'contact_id', 'registered_as', 'registered_at', 'registration_source')}
        ON CONFLICT (contact_id) DO UPDATE
        SET 
          registered_as = EXCLUDED.registered_as,
          registered_at = COALESCE(platform_status.registered_at, EXCLUDED.registered_at);
      `;
    }

    // 4. Mark dispatched in Supabase
    if (sourceType === 'buyer') {
      const dispatchedIds = rawBuyers.map((b) => b.id);
      await coldSql`
        UPDATE cold_buyers 
        SET status = 'dispatched', dispatched_at = now() 
        WHERE id = ANY(${dispatchedIds});
      `;
    } else {
      const dispatchedIds = rawVendors.map((v) => v.id);
      await coldSql`
        UPDATE cold_vendors 
        SET status = 'dispatched', dispatched_at = now() 
        WHERE id = ANY(${dispatchedIds});
      `;
    }

    safeRevalidatePath('/contacts');
    safeRevalidatePath('/directory');
    safeRevalidatePath('/calling');

    return {
      success: true,
      dispatchedCount: totalCount,
      roleAssigned: targetRole,
      message: `Successfully registered and dispatched ${totalCount} leads as ${targetRole.toUpperCase()} to Govardhan Team.`,
    };
  } catch (error: unknown) {
    console.error('Error dispatching leads to Neon:', error);
    const message = error instanceof Error ? error.message : 'Failed to dispatch leads to live queue.';
    return { success: false, error: message };
  } finally {
    if (neonPg) {
      await neonPg.end().catch(() => {});
    }
  }
}
