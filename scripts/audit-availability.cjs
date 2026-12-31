// Run with the compiled server in a trusted local environment; opens SQLite read-only.
const Database = require('better-sqlite3');
const { availabilityAudit } = require('../dist/db');
const pathname = process.argv[2];
if (!pathname || process.argv.length !== 3) {
  console.error('Usage: node scripts/audit-availability.cjs /path/to/hermes.db');
  process.exitCode = 2;
} else {
  const db = new Database(pathname, { readonly: true, fileMustExist: true });
  try {
    db.pragma('query_only = ON');
    process.stdout.write(JSON.stringify(availabilityAudit(db), null, 2) + '\n');
  } finally { db.close(); }
}
