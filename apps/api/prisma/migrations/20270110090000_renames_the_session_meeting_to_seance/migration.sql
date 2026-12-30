ALTER TABLE "docs"."ordre_du_jour_version" RENAME COLUMN "session_meeting_date" TO "seance_date";
ALTER TABLE "docs"."proces_verbal_version" RENAME COLUMN "session_meeting_date" TO "seance_date";
ALTER TABLE "docs"."proces_verbal_version" RENAME COLUMN "session_meeting_starting_time" TO "seance_starting_time";
ALTER TABLE "docs"."proces_verbal_version" RENAME COLUMN "session_meeting_ending_time" TO "seance_ending_time";
