import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_move_checklist_targets_name" AS ENUM('@', 'www');
  CREATE TYPE "public"."enum_move_checklist_targets_type" AS ENUM('A', 'AAAA', 'CNAME', 'ALIAS');
  CREATE TABLE "move_checklist_targets" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" "enum_move_checklist_targets_name" NOT NULL,
  	"type" "enum_move_checklist_targets_type" NOT NULL,
  	"value" varchar NOT NULL
  );
  
  CREATE TABLE "move_checklist" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"domain" varchar,
  	"when" varchar,
  	"contact" varchar,
  	"done_hosait_domain" boolean,
  	"done_quality_checks" boolean,
  	"done_redirects" boolean,
  	"done_forms" boolean,
  	"done_backup" boolean,
  	"done_access" boolean,
  	"done_dns_ordered" boolean,
  	"done_launch_on_domain" boolean,
  	"done_sitemap" boolean,
  	"done_old_hosting" boolean,
  	"baseline" jsonb,
  	"last_check" jsonb,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "move_checklist_targets" ADD CONSTRAINT "move_checklist_targets_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."move_checklist"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "move_checklist_targets_order_idx" ON "move_checklist_targets" USING btree ("_order");
  CREATE INDEX "move_checklist_targets_parent_id_idx" ON "move_checklist_targets" USING btree ("_parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "move_checklist_targets" CASCADE;
  DROP TABLE "move_checklist" CASCADE;
  DROP TYPE "public"."enum_move_checklist_targets_name";
  DROP TYPE "public"."enum_move_checklist_targets_type";`)
}
