import { runMidnightRfqHandoff } from '../lib/assignment/midnight-handoff';

async function main() {
  console.log('--- Starting Midnight RFQ Handoff Batch Job ---');
  const startTime = Date.now();

  try {
    const result = await runMidnightRfqHandoff();
    const duration = Date.now() - startTime;

    console.log(`\nBatch Run Completed in ${duration}ms`);
    console.log(`- Eligible Buyers Processed: ${result.processedCount}`);
    console.log(`- Transferred to Govardhan's Team: ${result.transferredCount}`);
    console.log(`- Already Owned / Skipped: ${result.skippedCount}`);

    if (result.transfers.length > 0) {
      console.log('\nTransfers Summary:');
      for (const t of result.transfers) {
        console.log(`  • Contact [${t.contactId}] ➜ Assigned to [${t.newOwnerId}]`);
      }
    }

    process.exit(0);
  } catch (err) {
    console.error('Midnight Handoff execution failed:', err);
    process.exit(1);
  }
}

main();
