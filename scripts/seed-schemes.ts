/**
 * Stub for seeding schemes to the database.
 * Usage: pnpm run seed:schemes
 */
import fs from 'node:fs/promises';
import path from 'node:path';

async function main() {
  console.log('Seeding schemes...');
  const dataPath = path.join(process.cwd(), 'data', 'schemes-seed.json');
  try {
    const rawData = await fs.readFile(dataPath, 'utf-8');
    const schemes = JSON.parse(rawData);
    console.log(`Found ${schemes.length} schemes in seed file.`);
    // TODO: Connect to Supabase and insert schemes
    console.log('Seed stub complete. Schemes will be seeded to DB once connected.');
  } catch (err) {
    console.error('Error seeding schemes:', err);
  }
}

main();
