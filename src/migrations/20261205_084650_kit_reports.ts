import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_kit_reports_status" AS ENUM('new', 'triaged', 'done');
  CREATE TABLE "kit_reports" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"host" varchar,
  	"source" varchar,
  	"summary" varchar,
  	"kit_commit" varchar,
  	"qc_passed" boolean,
  	"status" "enum_kit_reports_status" DEFAULT 'new',
  	"note" varchar,
  	"report" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "kit_reports_id" integer;
  CREATE INDEX "kit_reports_host_idx" ON "kit_reports" USING btree ("host");
  CREATE INDEX "kit_reports_status_idx" ON "kit_reports" USING btree ("status");
  CREATE INDEX "kit_reports_updated_at_idx" ON "kit_reports" USING btree ("updated_at");
  CREATE INDEX "kit_reports_created_at_idx" ON "kit_reports" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_kit_reports_fk" FOREIGN KEY ("kit_reports_id") REFERENCES "public"."kit_reports"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_kit_reports_id_idx" ON "payload_locked_documents_rels" USING btree ("kit_reports_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "kit_reports" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "kit_reports" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_kit_reports_fk";
  
  DROP INDEX "payload_locked_documents_rels_kit_reports_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "kit_reports_id";
  DROP TYPE "public"."enum_kit_reports_status";`)
}
