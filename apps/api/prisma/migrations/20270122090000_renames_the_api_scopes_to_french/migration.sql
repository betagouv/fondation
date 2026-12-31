UPDATE "identity_and_access_context"."api_client_scopes" SET "scope" = 'appels-a-candidatures:read' WHERE "scope" = 'calls-for-applications:read';
UPDATE "identity_and_access_context"."api_client_scopes" SET "scope" = 'candidatures:write' WHERE "scope" = 'applications:write';
