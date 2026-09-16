import fs from 'fs';
import readline from 'readline';
import Papa from 'papaparse';

async function main() {
  const fileStream = fs.createReadStream('vendor final data without registration.csv');
  const rl = readline.createInterface({
    input: fileStream,
    crlfDelay: Infinity,
  });

  const phones = new Set<string>();
  let totalLines = 0;
  let duplicatePhones = 0;
  let emptyPhones = 0;
  const states = new Map<string, number>();
  const categories = new Map<string, number>();

  let isHeader = true;

  for await (const line of rl) {
    totalLines++;
    if (isHeader) {
      isHeader = false;
      continue;
    }
    if (!line.trim()) continue;

    // Use PapaParse to parse single line accurately
    const parsed = Papa.parse<string[]>(line);
    if (!parsed.data || !parsed.data[0]) continue;
    const row = parsed.data[0];

    const company = (row[0] || '').trim();
    const phone = (row[1] || '').trim().replace(/[\s\-\(\)]/g, '');
    const state = (row[8] || '').trim();
    const category = (row[9] || '').trim();

    if (!phone) {
      emptyPhones++;
    } else if (phones.has(phone)) {
      duplicatePhones++;
    } else {
      phones.add(phone);
    }

    if (state) states.set(state, (states.get(state) || 0) + 1);
    if (category) categories.set(category, (categories.get(category) || 0) + 1);

    if (totalLines % 100000 === 0) {
      console.log(`Processed ${totalLines.toLocaleString()} lines... Unique phones so far: ${phones.size.toLocaleString()}`);
    }
  }

  console.log('\n--- Analysis of vendor final data without registration.csv ---');
  console.log('Total Rows:', totalLines - 1);
  console.log('Unique Phone Numbers:', phones.size);
  console.log('Duplicate Phone Numbers:', duplicatePhones);
  console.log('Empty Phone Numbers:', emptyPhones);

  const topStates = Array.from(states.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const topCategories = Array.from(categories.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8);

  console.log('Top States:', topStates);
  console.log('Top Categories:', topCategories);

  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
