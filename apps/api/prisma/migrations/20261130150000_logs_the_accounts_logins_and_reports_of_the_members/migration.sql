ALTER TYPE "identity_and_access_context"."logged_action_enum" ADD VALUE 'ACCOUNT_CREATED';
ALTER TYPE "identity_and_access_context"."logged_action_enum" ADD VALUE 'ACCOUNT_DEACTIVATED';
ALTER TYPE "identity_and_access_context"."logged_action_enum" ADD VALUE 'ACCOUNT_REACTIVATED';
ALTER TYPE "identity_and_access_context"."logged_action_enum" ADD VALUE 'ADMIN_RIGHT_GRANTED';
ALTER TYPE "identity_and_access_context"."logged_action_enum" ADD VALUE 'ADMIN_RIGHT_REVOKED';
ALTER TYPE "identity_and_access_context"."logged_action_enum" ADD VALUE 'EMAIL_CHANGED';
ALTER TYPE "identity_and_access_context"."logged_action_enum" ADD VALUE 'IMPERSONATION_ENDED';
ALTER TYPE "identity_and_access_context"."logged_action_enum" ADD VALUE 'IMPERSONATION_STARTED';
ALTER TYPE "identity_and_access_context"."logged_action_enum" ADD VALUE 'LOGGED_IN';
ALTER TYPE "identity_and_access_context"."logged_action_enum" ADD VALUE 'LOGGED_OUT';
ALTER TYPE "identity_and_access_context"."logged_action_enum" ADD VALUE 'PASSWORD_CHANGED';
ALTER TYPE "identity_and_access_context"."logged_action_enum" ADD VALUE 'REPORT_STATUS_DEFINED';
ALTER TYPE "identity_and_access_context"."logged_action_enum" ADD VALUE 'REPORT_UPDATED';
ALTER TYPE "identity_and_access_context"."logged_action_enum" ADD VALUE 'ROLE_CHANGED';

ALTER TYPE "identity_and_access_context"."action_target_type_enum" ADD VALUE 'REPORT';
ALTER TYPE "identity_and_access_context"."action_target_type_enum" ADD VALUE 'USER';
