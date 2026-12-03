import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_pages_blocks_cta_social_network" AS ENUM('linkedin', 'facebook', 'instagram', 'youtube', 'x');
  CREATE TYPE "public"."enum__pages_v_blocks_cta_social_network" AS ENUM('linkedin', 'facebook', 'instagram', 'youtube', 'x');
  CREATE TYPE "public"."enum_gsections_blocks_cta_social_network" AS ENUM('linkedin', 'facebook', 'instagram', 'youtube', 'x');
  CREATE TYPE "public"."enum__gsections_v_blocks_cta_social_network" AS ENUM('linkedin', 'facebook', 'instagram', 'youtube', 'x');
  CREATE TYPE "public"."enum_page_templates_blocks_cta_social_network" AS ENUM('linkedin', 'facebook', 'instagram', 'youtube', 'x');
  CREATE TYPE "public"."enum_section_presets_blocks_cta_social_network" AS ENUM('linkedin', 'facebook', 'instagram', 'youtube', 'x');
  CREATE TABLE "pages_blocks_cta_social" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"network" "enum_pages_blocks_cta_social_network",
  	"url" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_cta_social" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"network" "enum__pages_v_blocks_cta_social_network",
  	"url" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "gsections_blocks_cta_social" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"network" "enum_gsections_blocks_cta_social_network",
  	"url" varchar
  );
  
  CREATE TABLE "_gsections_v_blocks_cta_social" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"network" "enum__gsections_v_blocks_cta_social_network",
  	"url" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "page_templates_blocks_cta_social" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"network" "enum_page_templates_blocks_cta_social_network" NOT NULL,
  	"url" varchar NOT NULL
  );
  
  CREATE TABLE "section_presets_blocks_cta_social" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"network" "enum_section_presets_blocks_cta_social_network" NOT NULL,
  	"url" varchar NOT NULL
  );
  
  ALTER TABLE "pages_blocks_cards_items" ADD COLUMN "tags" varchar;
  ALTER TABLE "pages_blocks_cta" ADD COLUMN "form_id" integer;
  ALTER TABLE "pages_blocks_cta" ADD COLUMN "form_label" varchar;
  ALTER TABLE "_pages_v_blocks_cards_items" ADD COLUMN "tags" varchar;
  ALTER TABLE "_pages_v_blocks_cta" ADD COLUMN "form_id" integer;
  ALTER TABLE "_pages_v_blocks_cta" ADD COLUMN "form_label" varchar;
  ALTER TABLE "gsections_blocks_cards_items" ADD COLUMN "tags" varchar;
  ALTER TABLE "gsections_blocks_cta" ADD COLUMN "form_id" integer;
  ALTER TABLE "gsections_blocks_cta" ADD COLUMN "form_label" varchar;
  ALTER TABLE "_gsections_v_blocks_cards_items" ADD COLUMN "tags" varchar;
  ALTER TABLE "_gsections_v_blocks_cta" ADD COLUMN "form_id" integer;
  ALTER TABLE "_gsections_v_blocks_cta" ADD COLUMN "form_label" varchar;
  ALTER TABLE "page_templates_blocks_cards_items" ADD COLUMN "tags" varchar;
  ALTER TABLE "page_templates_blocks_cta" ADD COLUMN "form_id" integer;
  ALTER TABLE "page_templates_blocks_cta" ADD COLUMN "form_label" varchar;
  ALTER TABLE "section_presets_blocks_cards_items" ADD COLUMN "tags" varchar;
  ALTER TABLE "section_presets_blocks_cta" ADD COLUMN "form_id" integer;
  ALTER TABLE "section_presets_blocks_cta" ADD COLUMN "form_label" varchar;
  ALTER TABLE "pages_blocks_cta_social" ADD CONSTRAINT "pages_blocks_cta_social_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_cta"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_cta_social" ADD CONSTRAINT "_pages_v_blocks_cta_social_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_cta"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "gsections_blocks_cta_social" ADD CONSTRAINT "gsections_blocks_cta_social_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."gsections_blocks_cta"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_gsections_v_blocks_cta_social" ADD CONSTRAINT "_gsections_v_blocks_cta_social_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_gsections_v_blocks_cta"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "page_templates_blocks_cta_social" ADD CONSTRAINT "page_templates_blocks_cta_social_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."page_templates_blocks_cta"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "section_presets_blocks_cta_social" ADD CONSTRAINT "section_presets_blocks_cta_social_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."section_presets_blocks_cta"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "pages_blocks_cta_social_order_idx" ON "pages_blocks_cta_social" USING btree ("_order");
  CREATE INDEX "pages_blocks_cta_social_parent_id_idx" ON "pages_blocks_cta_social" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_cta_social_locale_idx" ON "pages_blocks_cta_social" USING btree ("_locale");
  CREATE INDEX "_pages_v_blocks_cta_social_order_idx" ON "_pages_v_blocks_cta_social" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_cta_social_parent_id_idx" ON "_pages_v_blocks_cta_social" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_cta_social_locale_idx" ON "_pages_v_blocks_cta_social" USING btree ("_locale");
  CREATE INDEX "gsections_blocks_cta_social_order_idx" ON "gsections_blocks_cta_social" USING btree ("_order");
  CREATE INDEX "gsections_blocks_cta_social_parent_id_idx" ON "gsections_blocks_cta_social" USING btree ("_parent_id");
  CREATE INDEX "gsections_blocks_cta_social_locale_idx" ON "gsections_blocks_cta_social" USING btree ("_locale");
  CREATE INDEX "_gsections_v_blocks_cta_social_order_idx" ON "_gsections_v_blocks_cta_social" USING btree ("_order");
  CREATE INDEX "_gsections_v_blocks_cta_social_parent_id_idx" ON "_gsections_v_blocks_cta_social" USING btree ("_parent_id");
  CREATE INDEX "_gsections_v_blocks_cta_social_locale_idx" ON "_gsections_v_blocks_cta_social" USING btree ("_locale");
  CREATE INDEX "page_templates_blocks_cta_social_order_idx" ON "page_templates_blocks_cta_social" USING btree ("_order");
  CREATE INDEX "page_templates_blocks_cta_social_parent_id_idx" ON "page_templates_blocks_cta_social" USING btree ("_parent_id");
  CREATE INDEX "page_templates_blocks_cta_social_locale_idx" ON "page_templates_blocks_cta_social" USING btree ("_locale");
  CREATE INDEX "section_presets_blocks_cta_social_order_idx" ON "section_presets_blocks_cta_social" USING btree ("_order");
  CREATE INDEX "section_presets_blocks_cta_social_parent_id_idx" ON "section_presets_blocks_cta_social" USING btree ("_parent_id");
  CREATE INDEX "section_presets_blocks_cta_social_locale_idx" ON "section_presets_blocks_cta_social" USING btree ("_locale");
  ALTER TABLE "pages_blocks_cta" ADD CONSTRAINT "pages_blocks_cta_form_id_forms_id_fk" FOREIGN KEY ("form_id") REFERENCES "public"."forms"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_cta" ADD CONSTRAINT "_pages_v_blocks_cta_form_id_forms_id_fk" FOREIGN KEY ("form_id") REFERENCES "public"."forms"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "gsections_blocks_cta" ADD CONSTRAINT "gsections_blocks_cta_form_id_forms_id_fk" FOREIGN KEY ("form_id") REFERENCES "public"."forms"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_gsections_v_blocks_cta" ADD CONSTRAINT "_gsections_v_blocks_cta_form_id_forms_id_fk" FOREIGN KEY ("form_id") REFERENCES "public"."forms"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "page_templates_blocks_cta" ADD CONSTRAINT "page_templates_blocks_cta_form_id_forms_id_fk" FOREIGN KEY ("form_id") REFERENCES "public"."forms"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "section_presets_blocks_cta" ADD CONSTRAINT "section_presets_blocks_cta_form_id_forms_id_fk" FOREIGN KEY ("form_id") REFERENCES "public"."forms"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "pages_blocks_cta_form_idx" ON "pages_blocks_cta" USING btree ("form_id");
  CREATE INDEX "_pages_v_blocks_cta_form_idx" ON "_pages_v_blocks_cta" USING btree ("form_id");
  CREATE INDEX "gsections_blocks_cta_form_idx" ON "gsections_blocks_cta" USING btree ("form_id");
  CREATE INDEX "_gsections_v_blocks_cta_form_idx" ON "_gsections_v_blocks_cta" USING btree ("form_id");
  CREATE INDEX "page_templates_blocks_cta_form_idx" ON "page_templates_blocks_cta" USING btree ("form_id");
  CREATE INDEX "section_presets_blocks_cta_form_idx" ON "section_presets_blocks_cta" USING btree ("form_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages_blocks_cta_social" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_cta_social" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "gsections_blocks_cta_social" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_gsections_v_blocks_cta_social" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "page_templates_blocks_cta_social" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "section_presets_blocks_cta_social" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "pages_blocks_cta_social" CASCADE;
  DROP TABLE "_pages_v_blocks_cta_social" CASCADE;
  DROP TABLE "gsections_blocks_cta_social" CASCADE;
  DROP TABLE "_gsections_v_blocks_cta_social" CASCADE;
  DROP TABLE "page_templates_blocks_cta_social" CASCADE;
  DROP TABLE "section_presets_blocks_cta_social" CASCADE;
  ALTER TABLE "pages_blocks_cta" DROP CONSTRAINT "pages_blocks_cta_form_id_forms_id_fk";
  
  ALTER TABLE "_pages_v_blocks_cta" DROP CONSTRAINT "_pages_v_blocks_cta_form_id_forms_id_fk";
  
  ALTER TABLE "gsections_blocks_cta" DROP CONSTRAINT "gsections_blocks_cta_form_id_forms_id_fk";
  
  ALTER TABLE "_gsections_v_blocks_cta" DROP CONSTRAINT "_gsections_v_blocks_cta_form_id_forms_id_fk";
  
  ALTER TABLE "page_templates_blocks_cta" DROP CONSTRAINT "page_templates_blocks_cta_form_id_forms_id_fk";
  
  ALTER TABLE "section_presets_blocks_cta" DROP CONSTRAINT "section_presets_blocks_cta_form_id_forms_id_fk";
  
  DROP INDEX "pages_blocks_cta_form_idx";
  DROP INDEX "_pages_v_blocks_cta_form_idx";
  DROP INDEX "gsections_blocks_cta_form_idx";
  DROP INDEX "_gsections_v_blocks_cta_form_idx";
  DROP INDEX "page_templates_blocks_cta_form_idx";
  DROP INDEX "section_presets_blocks_cta_form_idx";
  ALTER TABLE "pages_blocks_cards_items" DROP COLUMN "tags";
  ALTER TABLE "pages_blocks_cta" DROP COLUMN "form_id";
  ALTER TABLE "pages_blocks_cta" DROP COLUMN "form_label";
  ALTER TABLE "_pages_v_blocks_cards_items" DROP COLUMN "tags";
  ALTER TABLE "_pages_v_blocks_cta" DROP COLUMN "form_id";
  ALTER TABLE "_pages_v_blocks_cta" DROP COLUMN "form_label";
  ALTER TABLE "gsections_blocks_cards_items" DROP COLUMN "tags";
  ALTER TABLE "gsections_blocks_cta" DROP COLUMN "form_id";
  ALTER TABLE "gsections_blocks_cta" DROP COLUMN "form_label";
  ALTER TABLE "_gsections_v_blocks_cards_items" DROP COLUMN "tags";
  ALTER TABLE "_gsections_v_blocks_cta" DROP COLUMN "form_id";
  ALTER TABLE "_gsections_v_blocks_cta" DROP COLUMN "form_label";
  ALTER TABLE "page_templates_blocks_cards_items" DROP COLUMN "tags";
  ALTER TABLE "page_templates_blocks_cta" DROP COLUMN "form_id";
  ALTER TABLE "page_templates_blocks_cta" DROP COLUMN "form_label";
  ALTER TABLE "section_presets_blocks_cards_items" DROP COLUMN "tags";
  ALTER TABLE "section_presets_blocks_cta" DROP COLUMN "form_id";
  ALTER TABLE "section_presets_blocks_cta" DROP COLUMN "form_label";
  DROP TYPE "public"."enum_pages_blocks_cta_social_network";
  DROP TYPE "public"."enum__pages_v_blocks_cta_social_network";
  DROP TYPE "public"."enum_gsections_blocks_cta_social_network";
  DROP TYPE "public"."enum__gsections_v_blocks_cta_social_network";
  DROP TYPE "public"."enum_page_templates_blocks_cta_social_network";
  DROP TYPE "public"."enum_section_presets_blocks_cta_social_network";`)
}
