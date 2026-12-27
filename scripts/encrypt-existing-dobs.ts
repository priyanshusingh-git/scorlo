import { encryptDob, isEncryptedDob } from "../lib/dob-crypto";
import { getSql } from "../lib/db";

async function encryptTableColumn(table: "student_links" | "data_requests") {
  const sql = getSql();
  const rows = (await sql.query(`SELECT id, dob FROM ${table} WHERE dob IS NOT NULL`)) as Array<{
    id: string | number;
    dob: string;
  }>;

  let updated = 0;
  let skipped = 0;

  for (const row of rows) {
    if (!row.dob || isEncryptedDob(row.dob)) {
      skipped += 1;
      continue;
    }

    const encrypted = encryptDob(row.dob);
    await sql.query(`UPDATE ${table} SET dob = $1 WHERE id = $2`, [encrypted, row.id]);
    updated += 1;
  }

  console.log(`[${table}] encrypted=${updated}, skipped=${skipped}, total=${rows.length}`);
}

async function main() {
  if (!process.env.DOB_ENCRYPTION_KEY?.trim()) {
    throw new Error("Set DOB_ENCRYPTION_KEY before running this backfill script.");
  }

  await encryptTableColumn("student_links");
  await encryptTableColumn("data_requests");
  console.log("DOB encryption backfill complete.");
}

main().catch((error) => {
  console.error("DOB encryption backfill failed:", error);
  process.exit(1);
});
