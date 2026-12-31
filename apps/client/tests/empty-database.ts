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
        "data_administration_context"."fonction",
        "data_administration_context"."grade",
        "data_administration_context"."juridictions",
        "data_administration_context"."magistrat",
        "data_administration_context"."session",
        "docs"."ordre_du_jour",
        "files_context"."files",
        "identity_and_access_context"."users",
        "jobs"."ingestion_job",
        "jobs"."lolfi_transparence_anomaly",
        "reports_context"."rapports",
        "sessions_context"."session"
      cascade
    `;
  } finally {
    await sql.end();
  }
}
