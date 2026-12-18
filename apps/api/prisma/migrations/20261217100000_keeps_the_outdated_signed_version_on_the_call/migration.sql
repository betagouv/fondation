-- the signed version belongs to the call: a call signed without a generated document has none to carry it
ALTER TABLE "nominations_context"."call_for_applications"
ADD COLUMN "signed_version_outdated" BOOLEAN NOT NULL DEFAULT FALSE;

UPDATE "nominations_context"."call_for_applications" AS call
SET signed_version_outdated = TRUE
FROM "nominations_context"."call_for_applications_document" AS document
WHERE document.call_id = call.id AND document.signed_version_outdated;

ALTER TABLE "nominations_context"."call_for_applications_document"
DROP COLUMN "signed_version_outdated";
