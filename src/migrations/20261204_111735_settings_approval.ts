import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_gsections_workflow" AS ENUM('draft', 'in-review', 'approved', 'changes-requested');
  CREATE TYPE "public"."enum__gsections_v_version_workflow" AS ENUM('draft', 'in-review', 'approved', 'changes-requested');
  CREATE TYPE "public"."enum_site_settings_workflow" AS ENUM('draft', 'in-review', 'approved', 'changes-requested');
  CREATE TYPE "public"."enum__site_settings_v_version_workflow" AS ENUM('draft', 'in-review', 'approved', 'changes-requested');
  ALTER TABLE "gsections" ADD COLUMN "workflow" "enum_gsections_workflow" DEFAULT 'draft';
  ALTER TABLE "gsections" ADD COLUMN "submitted_by_id" integer;
  ALTER TABLE "_gsections_v" ADD COLUMN "version_workflow" "enum__gsections_v_version_workflow" DEFAULT 'draft';
  ALTER TABLE "_gsections_v" ADD COLUMN "version_submitted_by_id" integer;
  ALTER TABLE "site_settings" ADD COLUMN "workflow" "enum_site_settings_workflow" DEFAULT 'draft';
  ALTER TABLE "site_settings" ADD COLUMN "submitted_by_id" integer;
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_workflow" "enum__site_settings_v_version_workflow" DEFAULT 'draft';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_submitted_by_id" integer;
  ALTER TABLE "comments_rels" ADD COLUMN "site_settings_id" integer;
  ALTER TABLE "comments_rels" ADD COLUMN "gsections_id" integer;
  ALTER TABLE "gsections" ADD CONSTRAINT "gsections_submitted_by_id_users_id_fk" FOREIGN KEY ("submitted_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_gsections_v" ADD CONSTRAINT "_gsections_v_version_submitted_by_id_users_id_fk" FOREIGN KEY ("version_submitted_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_submitted_by_id_users_id_fk" FOREIGN KEY ("submitted_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_site_settings_v" ADD CONSTRAINT "_site_settings_v_version_submitted_by_id_users_id_fk" FOREIGN KEY ("version_submitted_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "comments_rels" ADD CONSTRAINT "comments_rels_site_settings_fk" FOREIGN KEY ("site_settings_id") REFERENCES "public"."site_settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "comments_rels" ADD CONSTRAINT "comments_rels_global_sections_fk" FOREIGN KEY ("gsections_id") REFERENCES "public"."gsections"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "gsections_workflow_idx" ON "gsections" USING btree ("workflow");
  CREATE INDEX "gsections_submitted_by_idx" ON "gsections" USING btree ("submitted_by_id");
  CREATE INDEX "_gsections_v_version_version_workflow_idx" ON "_gsections_v" USING btree ("version_workflow");
  CREATE INDEX "_gsections_v_version_version_submitted_by_idx" ON "_gsections_v" USING btree ("version_submitted_by_id");
  CREATE INDEX "site_settings_workflow_idx" ON "site_settings" USING btree ("workflow");
  CREATE INDEX "site_settings_submitted_by_idx" ON "site_settings" USING btree ("submitted_by_id");
  CREATE INDEX "_site_settings_v_version_version_workflow_idx" ON "_site_settings_v" USING btree ("version_workflow");
  CREATE INDEX "_site_settings_v_version_version_submitted_by_idx" ON "_site_settings_v" USING btree ("version_submitted_by_id");
  CREATE INDEX "comments_rels_site_settings_id_idx" ON "comments_rels" USING btree ("site_settings_id");
  CREATE INDEX "comments_rels_gsections_id_idx" ON "comments_rels" USING btree ("gsections_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "gsections" DROP CONSTRAINT "gsections_submitted_by_id_users_id_fk";
  
  ALTER TABLE "_gsections_v" DROP CONSTRAINT "_gsections_v_version_submitted_by_id_users_id_fk";
  
  ALTER TABLE "site_settings" DROP CONSTRAINT "site_settings_submitted_by_id_users_id_fk";
  
  ALTER TABLE "_site_settings_v" DROP CONSTRAINT "_site_settings_v_version_submitted_by_id_users_id_fk";
  
  ALTER TABLE "comments_rels" DROP CONSTRAINT "comments_rels_site_settings_fk";
  
  ALTER TABLE "comments_rels" DROP CONSTRAINT "comments_rels_global_sections_fk";
  
  DROP INDEX "gsections_workflow_idx";
  DROP INDEX "gsections_submitted_by_idx";
  DROP INDEX "_gsections_v_version_version_workflow_idx";
  DROP INDEX "_gsections_v_version_version_submitted_by_idx";
  DROP INDEX "site_settings_workflow_idx";
  DROP INDEX "site_settings_submitted_by_idx";
  DROP INDEX "_site_settings_v_version_version_workflow_idx";
  DROP INDEX "_site_settings_v_version_version_submitted_by_idx";
  DROP INDEX "comments_rels_site_settings_id_idx";
  DROP INDEX "comments_rels_gsections_id_idx";
  ALTER TABLE "gsections" DROP COLUMN "workflow";
  ALTER TABLE "gsections" DROP COLUMN "submitted_by_id";
  ALTER TABLE "_gsections_v" DROP COLUMN "version_workflow";
  ALTER TABLE "_gsections_v" DROP COLUMN "version_submitted_by_id";
  ALTER TABLE "site_settings" DROP COLUMN "workflow";
  ALTER TABLE "site_settings" DROP COLUMN "submitted_by_id";
  ALTER TABLE "_site_settings_v" DROP COLUMN "version_workflow";
  ALTER TABLE "_site_settings_v" DROP COLUMN "version_submitted_by_id";
  ALTER TABLE "comments_rels" DROP COLUMN "site_settings_id";
  ALTER TABLE "comments_rels" DROP COLUMN "gsections_id";
  DROP TYPE "public"."enum_gsections_workflow";
  DROP TYPE "public"."enum__gsections_v_version_workflow";
  DROP TYPE "public"."enum_site_settings_workflow";
  DROP TYPE "public"."enum__site_settings_v_version_workflow";`)
}
