import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_content_audit_log_via" AS ENUM('ai');
  CREATE TYPE "public"."enum_ai_requests_outcome" AS ENUM('applied', 'nothing', 'refused', 'failed');
  CREATE TABLE "ai_requests" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"user_id" integer,
  	"actor" varchar,
  	"site" varchar,
  	"page_id" integer,
  	"locale" varchar,
  	"request" varchar,
  	"outcome" "enum_ai_requests_outcome" NOT NULL,
  	"summary" varchar,
  	"changes" jsonb,
  	"model" varchar,
  	"input_tokens" numeric,
  	"output_tokens" numeric,
  	"cost_usd" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "content_audit_log" ADD COLUMN "via" "enum_content_audit_log_via";
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "ai_requests_id" integer;
  ALTER TABLE "ai_requests" ADD CONSTRAINT "ai_requests_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "ai_requests" ADD CONSTRAINT "ai_requests_page_id_pages_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "ai_requests_user_idx" ON "ai_requests" USING btree ("user_id");
  CREATE INDEX "ai_requests_site_idx" ON "ai_requests" USING btree ("site");
  CREATE INDEX "ai_requests_page_idx" ON "ai_requests" USING btree ("page_id");
  CREATE INDEX "ai_requests_updated_at_idx" ON "ai_requests" USING btree ("updated_at");
  CREATE INDEX "ai_requests_created_at_idx" ON "ai_requests" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_ai_requests_fk" FOREIGN KEY ("ai_requests_id") REFERENCES "public"."ai_requests"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_ai_requests_id_idx" ON "payload_locked_documents_rels" USING btree ("ai_requests_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "ai_requests" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "ai_requests" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_ai_requests_fk";
  
  DROP INDEX "payload_locked_documents_rels_ai_requests_id_idx";
  ALTER TABLE "content_audit_log" DROP COLUMN "via";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "ai_requests_id";
  DROP TYPE "public"."enum_content_audit_log_via";
  DROP TYPE "public"."enum_ai_requests_outcome";`)
}
