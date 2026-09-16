import fs from 'fs';
import readline from 'readline';

async function checkCompanies() {
  const rl = readline.createInterface({
    input: fs.createReadStream('vendor final data without registration.csv'),
    crlfDelay: Infinity,
  });

  const companies = new Set<string>();
  let totalLines = 0;
  let isHeader = true;

  for await (const line of rl) {
    totalLines++;
    if (isHeader) { isHeader = false; continue; }
    if (!line.trim()) continue;
    const firstComma = line.indexOf(',');
    if (firstComma > 0) {
      const comp = line.slice(0, firstComma).replace(/\"/g, '').trim().toLowerCase();
      if (comp) companies.add(comp);
    }
  }

  console.log('Total Lines:', totalLines);
  console.log('Unique Companies:', companies.size);
  process.exit(0);
}
checkCompanies().catch(console.error);
