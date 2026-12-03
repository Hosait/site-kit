import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "plan_records" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"target" varchar NOT NULL,
  	"ref" varchar NOT NULL,
  	"doc" numeric NOT NULL,
  	"hash" varchar NOT NULL,
  	"file_hash" varchar,
  	"doc_updated_at" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "plan_records_id" integer;
  CREATE INDEX "plan_records_target_idx" ON "plan_records" USING btree ("target");
  CREATE INDEX "plan_records_updated_at_idx" ON "plan_records" USING btree ("updated_at");
  CREATE INDEX "plan_records_created_at_idx" ON "plan_records" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_plan_records_fk" FOREIGN KEY ("plan_records_id") REFERENCES "public"."plan_records"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_plan_records_id_idx" ON "payload_locked_documents_rels" USING btree ("plan_records_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "plan_records" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "plan_records" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_plan_records_fk";
  
  DROP INDEX "payload_locked_documents_rels_plan_records_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "plan_records_id";`)
}
