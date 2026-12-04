import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_content_audit_log_via" ADD VALUE 'mcp';
  CREATE TABLE "ai_keys" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"user_id" integer,
  	"prefix" varchar,
  	"hash" varchar,
  	"expires_at" timestamp(3) with time zone NOT NULL,
  	"last_used_at" timestamp(3) with time zone,
  	"revoked" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "content_audit_log" ADD COLUMN "ai_key" varchar;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "ai_keys_id" integer;
  ALTER TABLE "ai_keys" ADD CONSTRAINT "ai_keys_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "ai_keys_user_idx" ON "ai_keys" USING btree ("user_id");
  CREATE UNIQUE INDEX "ai_keys_hash_idx" ON "ai_keys" USING btree ("hash");
  CREATE INDEX "ai_keys_updated_at_idx" ON "ai_keys" USING btree ("updated_at");
  CREATE INDEX "ai_keys_created_at_idx" ON "ai_keys" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_ai_keys_fk" FOREIGN KEY ("ai_keys_id") REFERENCES "public"."ai_keys"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_ai_keys_id_idx" ON "payload_locked_documents_rels" USING btree ("ai_keys_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "ai_keys" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "ai_keys" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_ai_keys_fk";
  
  ALTER TABLE "content_audit_log" ALTER COLUMN "via" SET DATA TYPE text;
  DROP TYPE "public"."enum_content_audit_log_via";
  CREATE TYPE "public"."enum_content_audit_log_via" AS ENUM('ai');
  ALTER TABLE "content_audit_log" ALTER COLUMN "via" SET DATA TYPE "public"."enum_content_audit_log_via" USING "via"::"public"."enum_content_audit_log_via";
  DROP INDEX "payload_locked_documents_rels_ai_keys_id_idx";
  ALTER TABLE "content_audit_log" DROP COLUMN "ai_key";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "ai_keys_id";`)
}
