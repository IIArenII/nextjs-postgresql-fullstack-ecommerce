import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
import postgres from 'postgres';
import fs from 'fs';
import path from 'path';

// Usage: node scripts/run_migration.mjs 010_add_rate_limits.sql
const name = process.argv[2];
if (!name) {
  console.error('Name a file from migrations/, e.g. 010_add_rate_limits.sql');
  process.exit(1);
}

const sql = postgres(process.env.DATABASE_URL);

async function run() {
  try {
    const file = path.join(process.cwd(), 'migrations', name);
    const content = fs.readFileSync(file, 'utf8');
    await sql.unsafe(content);
    console.log(`Migration ${name} executed successfully.`);
  } catch (e) {
    console.error(e);
    process.exitCode = 1;
  } finally {
    await sql.end();
  }
}
run();
