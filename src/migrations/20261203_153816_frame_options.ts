import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_pages_blocks_stats_links_link_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum_pages_blocks_stats_links_link_appearance" AS ENUM('primary', 'secondary', 'text');
  CREATE TYPE "public"."enum_pages_blocks_logo_wall_columns" AS ENUM('auto', '3', '4', '5', '6', '7');
  CREATE TYPE "public"."enum__pages_v_blocks_stats_links_link_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum__pages_v_blocks_stats_links_link_appearance" AS ENUM('primary', 'secondary', 'text');
  CREATE TYPE "public"."enum__pages_v_blocks_logo_wall_columns" AS ENUM('auto', '3', '4', '5', '6', '7');
  CREATE TYPE "public"."enum_gsections_blocks_stats_links_link_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum_gsections_blocks_stats_links_link_appearance" AS ENUM('primary', 'secondary', 'text');
  CREATE TYPE "public"."enum_gsections_blocks_logo_wall_columns" AS ENUM('auto', '3', '4', '5', '6', '7');
  CREATE TYPE "public"."enum__gsections_v_blocks_stats_links_link_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum__gsections_v_blocks_stats_links_link_appearance" AS ENUM('primary', 'secondary', 'text');
  CREATE TYPE "public"."enum__gsections_v_blocks_logo_wall_columns" AS ENUM('auto', '3', '4', '5', '6', '7');
  CREATE TYPE "public"."enum_page_templates_blocks_stats_links_link_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum_page_templates_blocks_stats_links_link_appearance" AS ENUM('primary', 'secondary', 'text');
  CREATE TYPE "public"."enum_page_templates_blocks_logo_wall_columns" AS ENUM('auto', '3', '4', '5', '6', '7');
  CREATE TYPE "public"."enum_section_presets_blocks_stats_links_link_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum_section_presets_blocks_stats_links_link_appearance" AS ENUM('primary', 'secondary', 'text');
  CREATE TYPE "public"."enum_section_presets_blocks_logo_wall_columns" AS ENUM('auto', '3', '4', '5', '6', '7');
  CREATE TYPE "public"."enum_appearance_page_title" AS ENUM('plain', 'band');
  CREATE TYPE "public"."enum_appearance_article_layout" AS ENUM('stacked', 'aside');
  CREATE TYPE "public"."enum_appearance_article_related" AS ENUM('show', 'hide');
  CREATE TYPE "public"."enum_appearance_footer_tone" AS ENUM('dark', 'light');
  CREATE TYPE "public"."enum__appearance_v_version_page_title" AS ENUM('plain', 'band');
  CREATE TYPE "public"."enum__appearance_v_version_article_layout" AS ENUM('stacked', 'aside');
  CREATE TYPE "public"."enum__appearance_v_version_article_related" AS ENUM('show', 'hide');
  CREATE TYPE "public"."enum__appearance_v_version_footer_tone" AS ENUM('dark', 'light');
  ALTER TYPE "public"."enum_pages_blocks_hero_variant" ADD VALUE 'panel' BEFORE 'wordmark';
  ALTER TYPE "public"."enum_pages_blocks_article_feed_look" ADD VALUE 'featured';
  ALTER TYPE "public"."enum_pages_blocks_article_feed_look" ADD VALUE 'row';
  ALTER TYPE "public"."enum_pages_blocks_article_feed_look" ADD VALUE 'table';
  ALTER TYPE "public"."enum_pages_blocks_people_layout" ADD VALUE 'accordion';
  ALTER TYPE "public"."enum__pages_v_blocks_hero_variant" ADD VALUE 'panel' BEFORE 'wordmark';
  ALTER TYPE "public"."enum__pages_v_blocks_article_feed_look" ADD VALUE 'featured';
  ALTER TYPE "public"."enum__pages_v_blocks_article_feed_look" ADD VALUE 'row';
  ALTER TYPE "public"."enum__pages_v_blocks_article_feed_look" ADD VALUE 'table';
  ALTER TYPE "public"."enum__pages_v_blocks_people_layout" ADD VALUE 'accordion';
  ALTER TYPE "public"."enum_gsections_blocks_hero_variant" ADD VALUE 'panel' BEFORE 'wordmark';
  ALTER TYPE "public"."enum_gsections_blocks_article_feed_look" ADD VALUE 'featured';
  ALTER TYPE "public"."enum_gsections_blocks_article_feed_look" ADD VALUE 'row';
  ALTER TYPE "public"."enum_gsections_blocks_article_feed_look" ADD VALUE 'table';
  ALTER TYPE "public"."enum_gsections_blocks_people_layout" ADD VALUE 'accordion';
  ALTER TYPE "public"."enum__gsections_v_blocks_hero_variant" ADD VALUE 'panel' BEFORE 'wordmark';
  ALTER TYPE "public"."enum__gsections_v_blocks_article_feed_look" ADD VALUE 'featured';
  ALTER TYPE "public"."enum__gsections_v_blocks_article_feed_look" ADD VALUE 'row';
  ALTER TYPE "public"."enum__gsections_v_blocks_article_feed_look" ADD VALUE 'table';
  ALTER TYPE "public"."enum__gsections_v_blocks_people_layout" ADD VALUE 'accordion';
  ALTER TYPE "public"."enum_page_templates_blocks_hero_variant" ADD VALUE 'panel' BEFORE 'wordmark';
  ALTER TYPE "public"."enum_page_templates_blocks_article_feed_look" ADD VALUE 'featured';
  ALTER TYPE "public"."enum_page_templates_blocks_article_feed_look" ADD VALUE 'row';
  ALTER TYPE "public"."enum_page_templates_blocks_article_feed_look" ADD VALUE 'table';
  ALTER TYPE "public"."enum_page_templates_blocks_people_layout" ADD VALUE 'accordion';
  ALTER TYPE "public"."enum_section_presets_blocks_hero_variant" ADD VALUE 'panel' BEFORE 'wordmark';
  ALTER TYPE "public"."enum_section_presets_blocks_article_feed_look" ADD VALUE 'featured';
  ALTER TYPE "public"."enum_section_presets_blocks_article_feed_look" ADD VALUE 'row';
  ALTER TYPE "public"."enum_section_presets_blocks_article_feed_look" ADD VALUE 'table';
  ALTER TYPE "public"."enum_section_presets_blocks_people_layout" ADD VALUE 'accordion';
  ALTER TYPE "public"."enum_appearance_blocks_article_feed" ADD VALUE 'featured';
  ALTER TYPE "public"."enum_appearance_blocks_article_feed" ADD VALUE 'row';
  ALTER TYPE "public"."enum_appearance_blocks_article_feed" ADD VALUE 'table';
  ALTER TYPE "public"."enum__appearance_v_version_blocks_article_feed" ADD VALUE 'featured';
  ALTER TYPE "public"."enum__appearance_v_version_blocks_article_feed" ADD VALUE 'row';
  ALTER TYPE "public"."enum__appearance_v_version_blocks_article_feed" ADD VALUE 'table';
  CREATE TABLE "pages_blocks_stats_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"link_type" "enum_pages_blocks_stats_links_link_type" DEFAULT 'reference',
  	"link_new_tab" boolean,
  	"link_url" varchar,
  	"link_label" varchar,
  	"link_appearance" "enum_pages_blocks_stats_links_link_appearance" DEFAULT 'primary'
  );
  
  CREATE TABLE "_pages_v_blocks_stats_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"link_type" "enum__pages_v_blocks_stats_links_link_type" DEFAULT 'reference',
  	"link_new_tab" boolean,
  	"link_url" varchar,
  	"link_label" varchar,
  	"link_appearance" "enum__pages_v_blocks_stats_links_link_appearance" DEFAULT 'primary',
  	"_uuid" varchar
  );
  
  CREATE TABLE "gsections_blocks_stats_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"link_type" "enum_gsections_blocks_stats_links_link_type" DEFAULT 'reference',
  	"link_new_tab" boolean,
  	"link_url" varchar,
  	"link_label" varchar,
  	"link_appearance" "enum_gsections_blocks_stats_links_link_appearance" DEFAULT 'primary'
  );
  
  CREATE TABLE "_gsections_v_blocks_stats_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"link_type" "enum__gsections_v_blocks_stats_links_link_type" DEFAULT 'reference',
  	"link_new_tab" boolean,
  	"link_url" varchar,
  	"link_label" varchar,
  	"link_appearance" "enum__gsections_v_blocks_stats_links_link_appearance" DEFAULT 'primary',
  	"_uuid" varchar
  );
  
  CREATE TABLE "page_templates_blocks_stats_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"link_type" "enum_page_templates_blocks_stats_links_link_type" DEFAULT 'reference',
  	"link_new_tab" boolean,
  	"link_url" varchar,
  	"link_label" varchar,
  	"link_appearance" "enum_page_templates_blocks_stats_links_link_appearance" DEFAULT 'primary'
  );
  
  CREATE TABLE "section_presets_blocks_stats_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"link_type" "enum_section_presets_blocks_stats_links_link_type" DEFAULT 'reference',
  	"link_new_tab" boolean,
  	"link_url" varchar,
  	"link_label" varchar,
  	"link_appearance" "enum_section_presets_blocks_stats_links_link_appearance" DEFAULT 'primary'
  );
  
  ALTER TABLE "pages_blocks_stats" ADD COLUMN "note" varchar;
  ALTER TABLE "pages_blocks_logo_wall" ADD COLUMN "columns" "enum_pages_blocks_logo_wall_columns" DEFAULT 'auto';
  ALTER TABLE "_pages_v_blocks_stats" ADD COLUMN "note" varchar;
  ALTER TABLE "_pages_v_blocks_logo_wall" ADD COLUMN "columns" "enum__pages_v_blocks_logo_wall_columns" DEFAULT 'auto';
  ALTER TABLE "gsections_blocks_stats" ADD COLUMN "note" varchar;
  ALTER TABLE "gsections_blocks_logo_wall" ADD COLUMN "columns" "enum_gsections_blocks_logo_wall_columns" DEFAULT 'auto';
  ALTER TABLE "_gsections_v_blocks_stats" ADD COLUMN "note" varchar;
  ALTER TABLE "_gsections_v_blocks_logo_wall" ADD COLUMN "columns" "enum__gsections_v_blocks_logo_wall_columns" DEFAULT 'auto';
  ALTER TABLE "page_templates_blocks_stats" ADD COLUMN "note" varchar;
  ALTER TABLE "page_templates_blocks_logo_wall" ADD COLUMN "columns" "enum_page_templates_blocks_logo_wall_columns" DEFAULT 'auto';
  ALTER TABLE "section_presets_blocks_stats" ADD COLUMN "note" varchar;
  ALTER TABLE "section_presets_blocks_logo_wall" ADD COLUMN "columns" "enum_section_presets_blocks_logo_wall_columns" DEFAULT 'auto';
  ALTER TABLE "site_settings" ADD COLUMN "footer_section_id" integer;
  ALTER TABLE "site_settings_locales" ADD COLUMN "footer_text" jsonb;
  ALTER TABLE "appearance" ADD COLUMN "page_title" "enum_appearance_page_title";
  ALTER TABLE "appearance" ADD COLUMN "article_layout" "enum_appearance_article_layout";
  ALTER TABLE "appearance" ADD COLUMN "article_related" "enum_appearance_article_related";
  ALTER TABLE "appearance" ADD COLUMN "footer_tone" "enum_appearance_footer_tone";
  ALTER TABLE "_appearance_v" ADD COLUMN "version_page_title" "enum__appearance_v_version_page_title";
  ALTER TABLE "_appearance_v" ADD COLUMN "version_article_layout" "enum__appearance_v_version_article_layout";
  ALTER TABLE "_appearance_v" ADD COLUMN "version_article_related" "enum__appearance_v_version_article_related";
  ALTER TABLE "_appearance_v" ADD COLUMN "version_footer_tone" "enum__appearance_v_version_footer_tone";
  ALTER TABLE "pages_blocks_stats_links" ADD CONSTRAINT "pages_blocks_stats_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_stats"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_stats_links" ADD CONSTRAINT "_pages_v_blocks_stats_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_stats"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "gsections_blocks_stats_links" ADD CONSTRAINT "gsections_blocks_stats_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."gsections_blocks_stats"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_gsections_v_blocks_stats_links" ADD CONSTRAINT "_gsections_v_blocks_stats_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_gsections_v_blocks_stats"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "page_templates_blocks_stats_links" ADD CONSTRAINT "page_templates_blocks_stats_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."page_templates_blocks_stats"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "section_presets_blocks_stats_links" ADD CONSTRAINT "section_presets_blocks_stats_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."section_presets_blocks_stats"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "pages_blocks_stats_links_order_idx" ON "pages_blocks_stats_links" USING btree ("_order");
  CREATE INDEX "pages_blocks_stats_links_parent_id_idx" ON "pages_blocks_stats_links" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_stats_links_locale_idx" ON "pages_blocks_stats_links" USING btree ("_locale");
  CREATE INDEX "_pages_v_blocks_stats_links_order_idx" ON "_pages_v_blocks_stats_links" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_stats_links_parent_id_idx" ON "_pages_v_blocks_stats_links" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_stats_links_locale_idx" ON "_pages_v_blocks_stats_links" USING btree ("_locale");
  CREATE INDEX "gsections_blocks_stats_links_order_idx" ON "gsections_blocks_stats_links" USING btree ("_order");
  CREATE INDEX "gsections_blocks_stats_links_parent_id_idx" ON "gsections_blocks_stats_links" USING btree ("_parent_id");
  CREATE INDEX "gsections_blocks_stats_links_locale_idx" ON "gsections_blocks_stats_links" USING btree ("_locale");
  CREATE INDEX "_gsections_v_blocks_stats_links_order_idx" ON "_gsections_v_blocks_stats_links" USING btree ("_order");
  CREATE INDEX "_gsections_v_blocks_stats_links_parent_id_idx" ON "_gsections_v_blocks_stats_links" USING btree ("_parent_id");
  CREATE INDEX "_gsections_v_blocks_stats_links_locale_idx" ON "_gsections_v_blocks_stats_links" USING btree ("_locale");
  CREATE INDEX "page_templates_blocks_stats_links_order_idx" ON "page_templates_blocks_stats_links" USING btree ("_order");
  CREATE INDEX "page_templates_blocks_stats_links_parent_id_idx" ON "page_templates_blocks_stats_links" USING btree ("_parent_id");
  CREATE INDEX "page_templates_blocks_stats_links_locale_idx" ON "page_templates_blocks_stats_links" USING btree ("_locale");
  CREATE INDEX "section_presets_blocks_stats_links_order_idx" ON "section_presets_blocks_stats_links" USING btree ("_order");
  CREATE INDEX "section_presets_blocks_stats_links_parent_id_idx" ON "section_presets_blocks_stats_links" USING btree ("_parent_id");
  CREATE INDEX "section_presets_blocks_stats_links_locale_idx" ON "section_presets_blocks_stats_links" USING btree ("_locale");
  ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_footer_section_id_gsections_id_fk" FOREIGN KEY ("footer_section_id") REFERENCES "public"."gsections"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "site_settings_footer_section_idx" ON "site_settings" USING btree ("footer_section_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages_blocks_stats_links" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_stats_links" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "gsections_blocks_stats_links" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_gsections_v_blocks_stats_links" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "page_templates_blocks_stats_links" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "section_presets_blocks_stats_links" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "pages_blocks_stats_links" CASCADE;
  DROP TABLE "_pages_v_blocks_stats_links" CASCADE;
  DROP TABLE "gsections_blocks_stats_links" CASCADE;
  DROP TABLE "_gsections_v_blocks_stats_links" CASCADE;
  DROP TABLE "page_templates_blocks_stats_links" CASCADE;
  DROP TABLE "section_presets_blocks_stats_links" CASCADE;
  ALTER TABLE "site_settings" DROP CONSTRAINT "site_settings_footer_section_id_gsections_id_fk";
  
  ALTER TABLE "pages_blocks_hero" ALTER COLUMN "variant" SET DATA TYPE text;
  ALTER TABLE "pages_blocks_hero" ALTER COLUMN "variant" SET DEFAULT 'text'::text;
  DROP TYPE "public"."enum_pages_blocks_hero_variant";
  CREATE TYPE "public"."enum_pages_blocks_hero_variant" AS ENUM('text', 'image', 'split', 'wordmark');
  ALTER TABLE "pages_blocks_hero" ALTER COLUMN "variant" SET DEFAULT 'text'::"public"."enum_pages_blocks_hero_variant";
  ALTER TABLE "pages_blocks_hero" ALTER COLUMN "variant" SET DATA TYPE "public"."enum_pages_blocks_hero_variant" USING "variant"::"public"."enum_pages_blocks_hero_variant";
  ALTER TABLE "pages_blocks_article_feed" ALTER COLUMN "look" SET DATA TYPE text;
  ALTER TABLE "pages_blocks_article_feed" ALTER COLUMN "look" SET DEFAULT 'auto'::text;
  DROP TYPE "public"."enum_pages_blocks_article_feed_look";
  CREATE TYPE "public"."enum_pages_blocks_article_feed_look" AS ENUM('auto', 'cards', 'list', 'editorial');
  ALTER TABLE "pages_blocks_article_feed" ALTER COLUMN "look" SET DEFAULT 'auto'::"public"."enum_pages_blocks_article_feed_look";
  ALTER TABLE "pages_blocks_article_feed" ALTER COLUMN "look" SET DATA TYPE "public"."enum_pages_blocks_article_feed_look" USING "look"::"public"."enum_pages_blocks_article_feed_look";
  ALTER TABLE "pages_blocks_people" ALTER COLUMN "layout" SET DATA TYPE text;
  ALTER TABLE "pages_blocks_people" ALTER COLUMN "layout" SET DEFAULT 'grid'::text;
  DROP TYPE "public"."enum_pages_blocks_people_layout";
  CREATE TYPE "public"."enum_pages_blocks_people_layout" AS ENUM('grid', 'list');
  ALTER TABLE "pages_blocks_people" ALTER COLUMN "layout" SET DEFAULT 'grid'::"public"."enum_pages_blocks_people_layout";
  ALTER TABLE "pages_blocks_people" ALTER COLUMN "layout" SET DATA TYPE "public"."enum_pages_blocks_people_layout" USING "layout"::"public"."enum_pages_blocks_people_layout";
  ALTER TABLE "_pages_v_blocks_hero" ALTER COLUMN "variant" SET DATA TYPE text;
  ALTER TABLE "_pages_v_blocks_hero" ALTER COLUMN "variant" SET DEFAULT 'text'::text;
  DROP TYPE "public"."enum__pages_v_blocks_hero_variant";
  CREATE TYPE "public"."enum__pages_v_blocks_hero_variant" AS ENUM('text', 'image', 'split', 'wordmark');
  ALTER TABLE "_pages_v_blocks_hero" ALTER COLUMN "variant" SET DEFAULT 'text'::"public"."enum__pages_v_blocks_hero_variant";
  ALTER TABLE "_pages_v_blocks_hero" ALTER COLUMN "variant" SET DATA TYPE "public"."enum__pages_v_blocks_hero_variant" USING "variant"::"public"."enum__pages_v_blocks_hero_variant";
  ALTER TABLE "_pages_v_blocks_article_feed" ALTER COLUMN "look" SET DATA TYPE text;
  ALTER TABLE "_pages_v_blocks_article_feed" ALTER COLUMN "look" SET DEFAULT 'auto'::text;
  DROP TYPE "public"."enum__pages_v_blocks_article_feed_look";
  CREATE TYPE "public"."enum__pages_v_blocks_article_feed_look" AS ENUM('auto', 'cards', 'list', 'editorial');
  ALTER TABLE "_pages_v_blocks_article_feed" ALTER COLUMN "look" SET DEFAULT 'auto'::"public"."enum__pages_v_blocks_article_feed_look";
  ALTER TABLE "_pages_v_blocks_article_feed" ALTER COLUMN "look" SET DATA TYPE "public"."enum__pages_v_blocks_article_feed_look" USING "look"::"public"."enum__pages_v_blocks_article_feed_look";
  ALTER TABLE "_pages_v_blocks_people" ALTER COLUMN "layout" SET DATA TYPE text;
  ALTER TABLE "_pages_v_blocks_people" ALTER COLUMN "layout" SET DEFAULT 'grid'::text;
  DROP TYPE "public"."enum__pages_v_blocks_people_layout";
  CREATE TYPE "public"."enum__pages_v_blocks_people_layout" AS ENUM('grid', 'list');
  ALTER TABLE "_pages_v_blocks_people" ALTER COLUMN "layout" SET DEFAULT 'grid'::"public"."enum__pages_v_blocks_people_layout";
  ALTER TABLE "_pages_v_blocks_people" ALTER COLUMN "layout" SET DATA TYPE "public"."enum__pages_v_blocks_people_layout" USING "layout"::"public"."enum__pages_v_blocks_people_layout";
  ALTER TABLE "gsections_blocks_hero" ALTER COLUMN "variant" SET DATA TYPE text;
  ALTER TABLE "gsections_blocks_hero" ALTER COLUMN "variant" SET DEFAULT 'text'::text;
  DROP TYPE "public"."enum_gsections_blocks_hero_variant";
  CREATE TYPE "public"."enum_gsections_blocks_hero_variant" AS ENUM('text', 'image', 'split', 'wordmark');
  ALTER TABLE "gsections_blocks_hero" ALTER COLUMN "variant" SET DEFAULT 'text'::"public"."enum_gsections_blocks_hero_variant";
  ALTER TABLE "gsections_blocks_hero" ALTER COLUMN "variant" SET DATA TYPE "public"."enum_gsections_blocks_hero_variant" USING "variant"::"public"."enum_gsections_blocks_hero_variant";
  ALTER TABLE "gsections_blocks_article_feed" ALTER COLUMN "look" SET DATA TYPE text;
  ALTER TABLE "gsections_blocks_article_feed" ALTER COLUMN "look" SET DEFAULT 'auto'::text;
  DROP TYPE "public"."enum_gsections_blocks_article_feed_look";
  CREATE TYPE "public"."enum_gsections_blocks_article_feed_look" AS ENUM('auto', 'cards', 'list', 'editorial');
  ALTER TABLE "gsections_blocks_article_feed" ALTER COLUMN "look" SET DEFAULT 'auto'::"public"."enum_gsections_blocks_article_feed_look";
  ALTER TABLE "gsections_blocks_article_feed" ALTER COLUMN "look" SET DATA TYPE "public"."enum_gsections_blocks_article_feed_look" USING "look"::"public"."enum_gsections_blocks_article_feed_look";
  ALTER TABLE "gsections_blocks_people" ALTER COLUMN "layout" SET DATA TYPE text;
  ALTER TABLE "gsections_blocks_people" ALTER COLUMN "layout" SET DEFAULT 'grid'::text;
  DROP TYPE "public"."enum_gsections_blocks_people_layout";
  CREATE TYPE "public"."enum_gsections_blocks_people_layout" AS ENUM('grid', 'list');
  ALTER TABLE "gsections_blocks_people" ALTER COLUMN "layout" SET DEFAULT 'grid'::"public"."enum_gsections_blocks_people_layout";
  ALTER TABLE "gsections_blocks_people" ALTER COLUMN "layout" SET DATA TYPE "public"."enum_gsections_blocks_people_layout" USING "layout"::"public"."enum_gsections_blocks_people_layout";
  ALTER TABLE "_gsections_v_blocks_hero" ALTER COLUMN "variant" SET DATA TYPE text;
  ALTER TABLE "_gsections_v_blocks_hero" ALTER COLUMN "variant" SET DEFAULT 'text'::text;
  DROP TYPE "public"."enum__gsections_v_blocks_hero_variant";
  CREATE TYPE "public"."enum__gsections_v_blocks_hero_variant" AS ENUM('text', 'image', 'split', 'wordmark');
  ALTER TABLE "_gsections_v_blocks_hero" ALTER COLUMN "variant" SET DEFAULT 'text'::"public"."enum__gsections_v_blocks_hero_variant";
  ALTER TABLE "_gsections_v_blocks_hero" ALTER COLUMN "variant" SET DATA TYPE "public"."enum__gsections_v_blocks_hero_variant" USING "variant"::"public"."enum__gsections_v_blocks_hero_variant";
  ALTER TABLE "_gsections_v_blocks_article_feed" ALTER COLUMN "look" SET DATA TYPE text;
  ALTER TABLE "_gsections_v_blocks_article_feed" ALTER COLUMN "look" SET DEFAULT 'auto'::text;
  DROP TYPE "public"."enum__gsections_v_blocks_article_feed_look";
  CREATE TYPE "public"."enum__gsections_v_blocks_article_feed_look" AS ENUM('auto', 'cards', 'list', 'editorial');
  ALTER TABLE "_gsections_v_blocks_article_feed" ALTER COLUMN "look" SET DEFAULT 'auto'::"public"."enum__gsections_v_blocks_article_feed_look";
  ALTER TABLE "_gsections_v_blocks_article_feed" ALTER COLUMN "look" SET DATA TYPE "public"."enum__gsections_v_blocks_article_feed_look" USING "look"::"public"."enum__gsections_v_blocks_article_feed_look";
  ALTER TABLE "_gsections_v_blocks_people" ALTER COLUMN "layout" SET DATA TYPE text;
  ALTER TABLE "_gsections_v_blocks_people" ALTER COLUMN "layout" SET DEFAULT 'grid'::text;
  DROP TYPE "public"."enum__gsections_v_blocks_people_layout";
  CREATE TYPE "public"."enum__gsections_v_blocks_people_layout" AS ENUM('grid', 'list');
  ALTER TABLE "_gsections_v_blocks_people" ALTER COLUMN "layout" SET DEFAULT 'grid'::"public"."enum__gsections_v_blocks_people_layout";
  ALTER TABLE "_gsections_v_blocks_people" ALTER COLUMN "layout" SET DATA TYPE "public"."enum__gsections_v_blocks_people_layout" USING "layout"::"public"."enum__gsections_v_blocks_people_layout";
  ALTER TABLE "page_templates_blocks_hero" ALTER COLUMN "variant" SET DATA TYPE text;
  ALTER TABLE "page_templates_blocks_hero" ALTER COLUMN "variant" SET DEFAULT 'text'::text;
  DROP TYPE "public"."enum_page_templates_blocks_hero_variant";
  CREATE TYPE "public"."enum_page_templates_blocks_hero_variant" AS ENUM('text', 'image', 'split', 'wordmark');
  ALTER TABLE "page_templates_blocks_hero" ALTER COLUMN "variant" SET DEFAULT 'text'::"public"."enum_page_templates_blocks_hero_variant";
  ALTER TABLE "page_templates_blocks_hero" ALTER COLUMN "variant" SET DATA TYPE "public"."enum_page_templates_blocks_hero_variant" USING "variant"::"public"."enum_page_templates_blocks_hero_variant";
  ALTER TABLE "page_templates_blocks_article_feed" ALTER COLUMN "look" SET DATA TYPE text;
  ALTER TABLE "page_templates_blocks_article_feed" ALTER COLUMN "look" SET DEFAULT 'auto'::text;
  DROP TYPE "public"."enum_page_templates_blocks_article_feed_look";
  CREATE TYPE "public"."enum_page_templates_blocks_article_feed_look" AS ENUM('auto', 'cards', 'list', 'editorial');
  ALTER TABLE "page_templates_blocks_article_feed" ALTER COLUMN "look" SET DEFAULT 'auto'::"public"."enum_page_templates_blocks_article_feed_look";
  ALTER TABLE "page_templates_blocks_article_feed" ALTER COLUMN "look" SET DATA TYPE "public"."enum_page_templates_blocks_article_feed_look" USING "look"::"public"."enum_page_templates_blocks_article_feed_look";
  ALTER TABLE "page_templates_blocks_people" ALTER COLUMN "layout" SET DATA TYPE text;
  ALTER TABLE "page_templates_blocks_people" ALTER COLUMN "layout" SET DEFAULT 'grid'::text;
  DROP TYPE "public"."enum_page_templates_blocks_people_layout";
  CREATE TYPE "public"."enum_page_templates_blocks_people_layout" AS ENUM('grid', 'list');
  ALTER TABLE "page_templates_blocks_people" ALTER COLUMN "layout" SET DEFAULT 'grid'::"public"."enum_page_templates_blocks_people_layout";
  ALTER TABLE "page_templates_blocks_people" ALTER COLUMN "layout" SET DATA TYPE "public"."enum_page_templates_blocks_people_layout" USING "layout"::"public"."enum_page_templates_blocks_people_layout";
  ALTER TABLE "section_presets_blocks_hero" ALTER COLUMN "variant" SET DATA TYPE text;
  ALTER TABLE "section_presets_blocks_hero" ALTER COLUMN "variant" SET DEFAULT 'text'::text;
  DROP TYPE "public"."enum_section_presets_blocks_hero_variant";
  CREATE TYPE "public"."enum_section_presets_blocks_hero_variant" AS ENUM('text', 'image', 'split', 'wordmark');
  ALTER TABLE "section_presets_blocks_hero" ALTER COLUMN "variant" SET DEFAULT 'text'::"public"."enum_section_presets_blocks_hero_variant";
  ALTER TABLE "section_presets_blocks_hero" ALTER COLUMN "variant" SET DATA TYPE "public"."enum_section_presets_blocks_hero_variant" USING "variant"::"public"."enum_section_presets_blocks_hero_variant";
  ALTER TABLE "section_presets_blocks_article_feed" ALTER COLUMN "look" SET DATA TYPE text;
  ALTER TABLE "section_presets_blocks_article_feed" ALTER COLUMN "look" SET DEFAULT 'auto'::text;
  DROP TYPE "public"."enum_section_presets_blocks_article_feed_look";
  CREATE TYPE "public"."enum_section_presets_blocks_article_feed_look" AS ENUM('auto', 'cards', 'list', 'editorial');
  ALTER TABLE "section_presets_blocks_article_feed" ALTER COLUMN "look" SET DEFAULT 'auto'::"public"."enum_section_presets_blocks_article_feed_look";
  ALTER TABLE "section_presets_blocks_article_feed" ALTER COLUMN "look" SET DATA TYPE "public"."enum_section_presets_blocks_article_feed_look" USING "look"::"public"."enum_section_presets_blocks_article_feed_look";
  ALTER TABLE "section_presets_blocks_people" ALTER COLUMN "layout" SET DATA TYPE text;
  ALTER TABLE "section_presets_blocks_people" ALTER COLUMN "layout" SET DEFAULT 'grid'::text;
  DROP TYPE "public"."enum_section_presets_blocks_people_layout";
  CREATE TYPE "public"."enum_section_presets_blocks_people_layout" AS ENUM('grid', 'list');
  ALTER TABLE "section_presets_blocks_people" ALTER COLUMN "layout" SET DEFAULT 'grid'::"public"."enum_section_presets_blocks_people_layout";
  ALTER TABLE "section_presets_blocks_people" ALTER COLUMN "layout" SET DATA TYPE "public"."enum_section_presets_blocks_people_layout" USING "layout"::"public"."enum_section_presets_blocks_people_layout";
  ALTER TABLE "appearance" ALTER COLUMN "blocks_article_feed" SET DATA TYPE text;
  DROP TYPE "public"."enum_appearance_blocks_article_feed";
  CREATE TYPE "public"."enum_appearance_blocks_article_feed" AS ENUM('cards', 'list', 'editorial');
  ALTER TABLE "appearance" ALTER COLUMN "blocks_article_feed" SET DATA TYPE "public"."enum_appearance_blocks_article_feed" USING "blocks_article_feed"::"public"."enum_appearance_blocks_article_feed";
  ALTER TABLE "_appearance_v" ALTER COLUMN "version_blocks_article_feed" SET DATA TYPE text;
  DROP TYPE "public"."enum__appearance_v_version_blocks_article_feed";
  CREATE TYPE "public"."enum__appearance_v_version_blocks_article_feed" AS ENUM('cards', 'list', 'editorial');
  ALTER TABLE "_appearance_v" ALTER COLUMN "version_blocks_article_feed" SET DATA TYPE "public"."enum__appearance_v_version_blocks_article_feed" USING "version_blocks_article_feed"::"public"."enum__appearance_v_version_blocks_article_feed";
  DROP INDEX "site_settings_footer_section_idx";
  ALTER TABLE "pages_blocks_stats" DROP COLUMN "note";
  ALTER TABLE "pages_blocks_logo_wall" DROP COLUMN "columns";
  ALTER TABLE "_pages_v_blocks_stats" DROP COLUMN "note";
  ALTER TABLE "_pages_v_blocks_logo_wall" DROP COLUMN "columns";
  ALTER TABLE "gsections_blocks_stats" DROP COLUMN "note";
  ALTER TABLE "gsections_blocks_logo_wall" DROP COLUMN "columns";
  ALTER TABLE "_gsections_v_blocks_stats" DROP COLUMN "note";
  ALTER TABLE "_gsections_v_blocks_logo_wall" DROP COLUMN "columns";
  ALTER TABLE "page_templates_blocks_stats" DROP COLUMN "note";
  ALTER TABLE "page_templates_blocks_logo_wall" DROP COLUMN "columns";
  ALTER TABLE "section_presets_blocks_stats" DROP COLUMN "note";
  ALTER TABLE "section_presets_blocks_logo_wall" DROP COLUMN "columns";
  ALTER TABLE "site_settings" DROP COLUMN "footer_section_id";
  ALTER TABLE "site_settings_locales" DROP COLUMN "footer_text";
  ALTER TABLE "appearance" DROP COLUMN "page_title";
  ALTER TABLE "appearance" DROP COLUMN "article_layout";
  ALTER TABLE "appearance" DROP COLUMN "article_related";
  ALTER TABLE "appearance" DROP COLUMN "footer_tone";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_page_title";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_article_layout";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_article_related";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_footer_tone";
  DROP TYPE "public"."enum_pages_blocks_stats_links_link_type";
  DROP TYPE "public"."enum_pages_blocks_stats_links_link_appearance";
  DROP TYPE "public"."enum_pages_blocks_logo_wall_columns";
  DROP TYPE "public"."enum__pages_v_blocks_stats_links_link_type";
  DROP TYPE "public"."enum__pages_v_blocks_stats_links_link_appearance";
  DROP TYPE "public"."enum__pages_v_blocks_logo_wall_columns";
  DROP TYPE "public"."enum_gsections_blocks_stats_links_link_type";
  DROP TYPE "public"."enum_gsections_blocks_stats_links_link_appearance";
  DROP TYPE "public"."enum_gsections_blocks_logo_wall_columns";
  DROP TYPE "public"."enum__gsections_v_blocks_stats_links_link_type";
  DROP TYPE "public"."enum__gsections_v_blocks_stats_links_link_appearance";
  DROP TYPE "public"."enum__gsections_v_blocks_logo_wall_columns";
  DROP TYPE "public"."enum_page_templates_blocks_stats_links_link_type";
  DROP TYPE "public"."enum_page_templates_blocks_stats_links_link_appearance";
  DROP TYPE "public"."enum_page_templates_blocks_logo_wall_columns";
  DROP TYPE "public"."enum_section_presets_blocks_stats_links_link_type";
  DROP TYPE "public"."enum_section_presets_blocks_stats_links_link_appearance";
  DROP TYPE "public"."enum_section_presets_blocks_logo_wall_columns";
  DROP TYPE "public"."enum_appearance_page_title";
  DROP TYPE "public"."enum_appearance_article_layout";
  DROP TYPE "public"."enum_appearance_article_related";
  DROP TYPE "public"."enum_appearance_footer_tone";
  DROP TYPE "public"."enum__appearance_v_version_page_title";
  DROP TYPE "public"."enum__appearance_v_version_article_layout";
  DROP TYPE "public"."enum__appearance_v_version_article_related";
  DROP TYPE "public"."enum__appearance_v_version_footer_tone";`)
}
