/**
 * Applies the migrations an existing database would already have, loads a
 * realistic legacy fixture, then applies the remediation migrations and checks
 * that every old row is still readable and correct.
 *
 * Requires a disposable local PostgreSQL server:
 *
 *   MIGRATION_TEST_DATABASE_URL=postgresql://postgres:test@127.0.0.1:55432/postgres \
 *     npm run db:test
 */

import { readFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import pg from "pg";

const { Client } = pg;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const migrationsDir = path.join(root, "supabase", "migrations");
const testsDir = path.join(root, "supabase", "tests");
const cutoff = "20261229120000_security_remediation.sql";

const adminUrlText = process.env.MIGRATION_TEST_DATABASE_URL;
if (!adminUrlText) {
  console.error(
    "MIGRATION_TEST_DATABASE_URL must point at a disposable local PostgreSQL database.",
  );
  process.exit(1);
}

const adminUrl = new URL(adminUrlText);
const host = adminUrl.hostname.replace(/^\[|\]$/g, "");
const localHosts = new Set(["localhost", "127.0.0.1", "::1"]);
if (!localHosts.has(host) && process.env.MIGRATION_TEST_ALLOW_REMOTE !== "1") {
  console.error(
    `Refusing to create a temporary database on non-local host "${host}". ` +
      "Set MIGRATION_TEST_ALLOW_REMOTE=1 only for a disposable test server.",
  );
  process.exit(1);
}

const files = (await readdir(migrationsDir)).filter((file) => file.endsWith(".sql")).sort();
const baseline = files.filter((file) => file < cutoff);
const upgrade = files.filter((file) => file >= cutoff);
if (baseline.length === 0 || upgrade.length === 0 || !files.includes(cutoff)) {
  console.error(`Could not split migrations around ${cutoff}.`);
  process.exit(1);
}

const databaseName = `flash_upgrade_${process.pid}_${Date.now()}`;
const testUrl = new URL(adminUrl);
testUrl.pathname = `/${databaseName}`;
const admin = new Client({ connectionString: adminUrl.toString() });
const test = new Client({ connectionString: testUrl.toString() });

const runSql = async (client, file) => {
  const sql = (await readFile(file, "utf8")).replace(/\r\n/g, "\n");
  await client.query(sql);
};

await admin.connect();
try {
  await admin.query(`create database "${databaseName}"`);
  await test.connect();

  for (const role of ["anon", "authenticated", "service_role"]) {
    const exists = await test.query("select 1 from pg_roles where rolname = $1", [role]);
    if (exists.rowCount === 0) {
      await test.query(`create role ${role} nologin noinherit`);
    }
  }

  for (const file of baseline) {
    await runSql(test, path.join(migrationsDir, file));
  }
  await runSql(test, path.join(testsDir, "security-remediation-legacy-fixture.sql"));
  for (const file of upgrade) {
    await runSql(test, path.join(migrationsDir, file));
  }
  await runSql(test, path.join(testsDir, "security-remediation-legacy-verify.sql"));

  console.log(
    `legacy upgrade passed: ${baseline.length} baseline migrations, ` +
      `${upgrade.length} remediation migrations, legacy fixture and payouts preserved.`,
  );
} finally {
  await test.end().catch(() => {});
  await admin.query(`drop database if exists "${databaseName}" with (force)`).catch(async (error) => {
    if (error.code !== "42601") throw error;
    await admin.query(`drop database if exists "${databaseName}"`).catch(() => {});
  });
  await admin.end().catch(() => {});
}
