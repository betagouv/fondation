DROP TABLE "nominations_context"."comment_access";
DROP TABLE "reports_context"."rapport_rule";

ALTER TABLE "files_context"."files" DROP COLUMN "storage_provider";
ALTER TABLE "nominations_context"."session"
    DROP COLUMN "due_date",
    DROP COLUMN "is_validated",
    DROP COLUMN "lolfi_session_id",
    DROP COLUMN "observations_closing_date",
    DROP COLUMN "poste_start_date",
    DROP COLUMN "session_import_id",
    DROP COLUMN "version";

DROP TYPE "files_context"."storage_provider";
DROP TYPE "reports_context"."rule_group";
DROP TYPE "reports_context"."rule_name";
