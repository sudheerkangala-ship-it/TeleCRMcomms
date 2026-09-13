import { NextRequest, NextResponse } from 'next/server';
import { runMidnightRfqHandoff } from '@/lib/assignment/midnight-handoff';

/**
 * Midnight Scheduled Cron Route:
 * Triggered at 00:00 daily via Vercel Cron, external scheduler, or manual ping.
 *
 * Checks for CRON_SECRET or Bearer token matching CRON_SECRET env variable if set.
 */
export async function GET(req: NextRequest) {
  return handleHandoff(req);
}

export async function POST(req: NextRequest) {
  return handleHandoff(req);
}

async function handleHandoff(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get('authorization');

  // Verify secret if CRON_SECRET is configured
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const result = await runMidnightRfqHandoff();
    return NextResponse.json({
      success: true,
      timestamp: new Date().toISOString(),
      ...result,
    });
  } catch (error: unknown) {
    console.error('Error executing midnight RFQ handoff cron:', error);
    return NextResponse.json(
      { success: false, error: (error as Error).message },
      { status: 500 }
    );
  }
}
