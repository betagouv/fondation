import postgres from 'postgres';

export const databaseUrl =
  process.env.DATABASE_URL || 'postgres://fondation:secret@localhost:5435/fondation_test';

/** every run seeds its own sessions: past ones would push the new one out of the first page of the lists */
export async function emptyDatabase(): Promise<void> {
  const sql = postgres(databaseUrl, { onnotice: () => {} });
  try {
    // one statement: each cascade reaches the same tables, and emptying one twice in a transaction takes half a second
    await sql`
      truncate
        "identity_and_access_context"."users",
        "data_administration_context"."session",
        "data_administration_context"."jurisdictions",
        "data_administration_context"."function",
        "data_administration_context"."grade",
        "data_administration_context"."magistrat",
        "nominations_context"."session",
        "reports_context"."reports",
        "files_context"."files",
        "jobs"."ingestion_job",
        "jobs"."lolfi_transparence_anomaly",
        "docs"."ordre_du_jour"
      cascade
    `;
  } finally {
    await sql.end();
  }
}
