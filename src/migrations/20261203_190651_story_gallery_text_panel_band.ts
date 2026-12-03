import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_pages_blocks_text_image_layout" ADD VALUE 'panel';
  ALTER TYPE "public"."enum_pages_blocks_article_feed_look" ADD VALUE 'gallery';
  ALTER TYPE "public"."enum__pages_v_blocks_text_image_layout" ADD VALUE 'panel';
  ALTER TYPE "public"."enum__pages_v_blocks_article_feed_look" ADD VALUE 'gallery';
  ALTER TYPE "public"."enum_gsections_blocks_text_image_layout" ADD VALUE 'panel';
  ALTER TYPE "public"."enum_gsections_blocks_article_feed_look" ADD VALUE 'gallery';
  ALTER TYPE "public"."enum__gsections_v_blocks_text_image_layout" ADD VALUE 'panel';
  ALTER TYPE "public"."enum__gsections_v_blocks_article_feed_look" ADD VALUE 'gallery';
  ALTER TYPE "public"."enum_page_templates_blocks_text_image_layout" ADD VALUE 'panel';
  ALTER TYPE "public"."enum_page_templates_blocks_article_feed_look" ADD VALUE 'gallery';
  ALTER TYPE "public"."enum_section_presets_blocks_text_image_layout" ADD VALUE 'panel';
  ALTER TYPE "public"."enum_section_presets_blocks_article_feed_look" ADD VALUE 'gallery';
  ALTER TYPE "public"."enum_appearance_blocks_article_feed" ADD VALUE 'gallery';
  ALTER TYPE "public"."enum__appearance_v_version_blocks_article_feed" ADD VALUE 'gallery';
  ALTER TABLE "pages_locales" ADD COLUMN "band_title" varchar;
  ALTER TABLE "_pages_v_locales" ADD COLUMN "version_band_title" varchar;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages_blocks_text_image" ALTER COLUMN "layout" SET DATA TYPE text;
  ALTER TABLE "pages_blocks_text_image" ALTER COLUMN "layout" SET DEFAULT 'split'::text;
  DROP TYPE "public"."enum_pages_blocks_text_image_layout";
  CREATE TYPE "public"."enum_pages_blocks_text_image_layout" AS ENUM('split', 'feature');
  ALTER TABLE "pages_blocks_text_image" ALTER COLUMN "layout" SET DEFAULT 'split'::"public"."enum_pages_blocks_text_image_layout";
  ALTER TABLE "pages_blocks_text_image" ALTER COLUMN "layout" SET DATA TYPE "public"."enum_pages_blocks_text_image_layout" USING "layout"::"public"."enum_pages_blocks_text_image_layout";
  ALTER TABLE "pages_blocks_article_feed" ALTER COLUMN "look" SET DATA TYPE text;
  ALTER TABLE "pages_blocks_article_feed" ALTER COLUMN "look" SET DEFAULT 'auto'::text;
  DROP TYPE "public"."enum_pages_blocks_article_feed_look";
  CREATE TYPE "public"."enum_pages_blocks_article_feed_look" AS ENUM('auto', 'cards', 'list', 'editorial', 'featured', 'row', 'table');
  ALTER TABLE "pages_blocks_article_feed" ALTER COLUMN "look" SET DEFAULT 'auto'::"public"."enum_pages_blocks_article_feed_look";
  ALTER TABLE "pages_blocks_article_feed" ALTER COLUMN "look" SET DATA TYPE "public"."enum_pages_blocks_article_feed_look" USING "look"::"public"."enum_pages_blocks_article_feed_look";
  ALTER TABLE "_pages_v_blocks_text_image" ALTER COLUMN "layout" SET DATA TYPE text;
  ALTER TABLE "_pages_v_blocks_text_image" ALTER COLUMN "layout" SET DEFAULT 'split'::text;
  DROP TYPE "public"."enum__pages_v_blocks_text_image_layout";
  CREATE TYPE "public"."enum__pages_v_blocks_text_image_layout" AS ENUM('split', 'feature');
  ALTER TABLE "_pages_v_blocks_text_image" ALTER COLUMN "layout" SET DEFAULT 'split'::"public"."enum__pages_v_blocks_text_image_layout";
  ALTER TABLE "_pages_v_blocks_text_image" ALTER COLUMN "layout" SET DATA TYPE "public"."enum__pages_v_blocks_text_image_layout" USING "layout"::"public"."enum__pages_v_blocks_text_image_layout";
  ALTER TABLE "_pages_v_blocks_article_feed" ALTER COLUMN "look" SET DATA TYPE text;
  ALTER TABLE "_pages_v_blocks_article_feed" ALTER COLUMN "look" SET DEFAULT 'auto'::text;
  DROP TYPE "public"."enum__pages_v_blocks_article_feed_look";
  CREATE TYPE "public"."enum__pages_v_blocks_article_feed_look" AS ENUM('auto', 'cards', 'list', 'editorial', 'featured', 'row', 'table');
  ALTER TABLE "_pages_v_blocks_article_feed" ALTER COLUMN "look" SET DEFAULT 'auto'::"public"."enum__pages_v_blocks_article_feed_look";
  ALTER TABLE "_pages_v_blocks_article_feed" ALTER COLUMN "look" SET DATA TYPE "public"."enum__pages_v_blocks_article_feed_look" USING "look"::"public"."enum__pages_v_blocks_article_feed_look";
  ALTER TABLE "gsections_blocks_text_image" ALTER COLUMN "layout" SET DATA TYPE text;
  ALTER TABLE "gsections_blocks_text_image" ALTER COLUMN "layout" SET DEFAULT 'split'::text;
  DROP TYPE "public"."enum_gsections_blocks_text_image_layout";
  CREATE TYPE "public"."enum_gsections_blocks_text_image_layout" AS ENUM('split', 'feature');
  ALTER TABLE "gsections_blocks_text_image" ALTER COLUMN "layout" SET DEFAULT 'split'::"public"."enum_gsections_blocks_text_image_layout";
  ALTER TABLE "gsections_blocks_text_image" ALTER COLUMN "layout" SET DATA TYPE "public"."enum_gsections_blocks_text_image_layout" USING "layout"::"public"."enum_gsections_blocks_text_image_layout";
  ALTER TABLE "gsections_blocks_article_feed" ALTER COLUMN "look" SET DATA TYPE text;
  ALTER TABLE "gsections_blocks_article_feed" ALTER COLUMN "look" SET DEFAULT 'auto'::text;
  DROP TYPE "public"."enum_gsections_blocks_article_feed_look";
  CREATE TYPE "public"."enum_gsections_blocks_article_feed_look" AS ENUM('auto', 'cards', 'list', 'editorial', 'featured', 'row', 'table');
  ALTER TABLE "gsections_blocks_article_feed" ALTER COLUMN "look" SET DEFAULT 'auto'::"public"."enum_gsections_blocks_article_feed_look";
  ALTER TABLE "gsections_blocks_article_feed" ALTER COLUMN "look" SET DATA TYPE "public"."enum_gsections_blocks_article_feed_look" USING "look"::"public"."enum_gsections_blocks_article_feed_look";
  ALTER TABLE "_gsections_v_blocks_text_image" ALTER COLUMN "layout" SET DATA TYPE text;
  ALTER TABLE "_gsections_v_blocks_text_image" ALTER COLUMN "layout" SET DEFAULT 'split'::text;
  DROP TYPE "public"."enum__gsections_v_blocks_text_image_layout";
  CREATE TYPE "public"."enum__gsections_v_blocks_text_image_layout" AS ENUM('split', 'feature');
  ALTER TABLE "_gsections_v_blocks_text_image" ALTER COLUMN "layout" SET DEFAULT 'split'::"public"."enum__gsections_v_blocks_text_image_layout";
  ALTER TABLE "_gsections_v_blocks_text_image" ALTER COLUMN "layout" SET DATA TYPE "public"."enum__gsections_v_blocks_text_image_layout" USING "layout"::"public"."enum__gsections_v_blocks_text_image_layout";
  ALTER TABLE "_gsections_v_blocks_article_feed" ALTER COLUMN "look" SET DATA TYPE text;
  ALTER TABLE "_gsections_v_blocks_article_feed" ALTER COLUMN "look" SET DEFAULT 'auto'::text;
  DROP TYPE "public"."enum__gsections_v_blocks_article_feed_look";
  CREATE TYPE "public"."enum__gsections_v_blocks_article_feed_look" AS ENUM('auto', 'cards', 'list', 'editorial', 'featured', 'row', 'table');
  ALTER TABLE "_gsections_v_blocks_article_feed" ALTER COLUMN "look" SET DEFAULT 'auto'::"public"."enum__gsections_v_blocks_article_feed_look";
  ALTER TABLE "_gsections_v_blocks_article_feed" ALTER COLUMN "look" SET DATA TYPE "public"."enum__gsections_v_blocks_article_feed_look" USING "look"::"public"."enum__gsections_v_blocks_article_feed_look";
  ALTER TABLE "page_templates_blocks_text_image" ALTER COLUMN "layout" SET DATA TYPE text;
  ALTER TABLE "page_templates_blocks_text_image" ALTER COLUMN "layout" SET DEFAULT 'split'::text;
  DROP TYPE "public"."enum_page_templates_blocks_text_image_layout";
  CREATE TYPE "public"."enum_page_templates_blocks_text_image_layout" AS ENUM('split', 'feature');
  ALTER TABLE "page_templates_blocks_text_image" ALTER COLUMN "layout" SET DEFAULT 'split'::"public"."enum_page_templates_blocks_text_image_layout";
  ALTER TABLE "page_templates_blocks_text_image" ALTER COLUMN "layout" SET DATA TYPE "public"."enum_page_templates_blocks_text_image_layout" USING "layout"::"public"."enum_page_templates_blocks_text_image_layout";
  ALTER TABLE "page_templates_blocks_article_feed" ALTER COLUMN "look" SET DATA TYPE text;
  ALTER TABLE "page_templates_blocks_article_feed" ALTER COLUMN "look" SET DEFAULT 'auto'::text;
  DROP TYPE "public"."enum_page_templates_blocks_article_feed_look";
  CREATE TYPE "public"."enum_page_templates_blocks_article_feed_look" AS ENUM('auto', 'cards', 'list', 'editorial', 'featured', 'row', 'table');
  ALTER TABLE "page_templates_blocks_article_feed" ALTER COLUMN "look" SET DEFAULT 'auto'::"public"."enum_page_templates_blocks_article_feed_look";
  ALTER TABLE "page_templates_blocks_article_feed" ALTER COLUMN "look" SET DATA TYPE "public"."enum_page_templates_blocks_article_feed_look" USING "look"::"public"."enum_page_templates_blocks_article_feed_look";
  ALTER TABLE "section_presets_blocks_text_image" ALTER COLUMN "layout" SET DATA TYPE text;
  ALTER TABLE "section_presets_blocks_text_image" ALTER COLUMN "layout" SET DEFAULT 'split'::text;
  DROP TYPE "public"."enum_section_presets_blocks_text_image_layout";
  CREATE TYPE "public"."enum_section_presets_blocks_text_image_layout" AS ENUM('split', 'feature');
  ALTER TABLE "section_presets_blocks_text_image" ALTER COLUMN "layout" SET DEFAULT 'split'::"public"."enum_section_presets_blocks_text_image_layout";
  ALTER TABLE "section_presets_blocks_text_image" ALTER COLUMN "layout" SET DATA TYPE "public"."enum_section_presets_blocks_text_image_layout" USING "layout"::"public"."enum_section_presets_blocks_text_image_layout";
  ALTER TABLE "section_presets_blocks_article_feed" ALTER COLUMN "look" SET DATA TYPE text;
  ALTER TABLE "section_presets_blocks_article_feed" ALTER COLUMN "look" SET DEFAULT 'auto'::text;
  DROP TYPE "public"."enum_section_presets_blocks_article_feed_look";
  CREATE TYPE "public"."enum_section_presets_blocks_article_feed_look" AS ENUM('auto', 'cards', 'list', 'editorial', 'featured', 'row', 'table');
  ALTER TABLE "section_presets_blocks_article_feed" ALTER COLUMN "look" SET DEFAULT 'auto'::"public"."enum_section_presets_blocks_article_feed_look";
  ALTER TABLE "section_presets_blocks_article_feed" ALTER COLUMN "look" SET DATA TYPE "public"."enum_section_presets_blocks_article_feed_look" USING "look"::"public"."enum_section_presets_blocks_article_feed_look";
  ALTER TABLE "appearance" ALTER COLUMN "blocks_article_feed" SET DATA TYPE text;
  DROP TYPE "public"."enum_appearance_blocks_article_feed";
  CREATE TYPE "public"."enum_appearance_blocks_article_feed" AS ENUM('cards', 'list', 'editorial', 'featured', 'row', 'table');
  ALTER TABLE "appearance" ALTER COLUMN "blocks_article_feed" SET DATA TYPE "public"."enum_appearance_blocks_article_feed" USING "blocks_article_feed"::"public"."enum_appearance_blocks_article_feed";
  ALTER TABLE "_appearance_v" ALTER COLUMN "version_blocks_article_feed" SET DATA TYPE text;
  DROP TYPE "public"."enum__appearance_v_version_blocks_article_feed";
  CREATE TYPE "public"."enum__appearance_v_version_blocks_article_feed" AS ENUM('cards', 'list', 'editorial', 'featured', 'row', 'table');
  ALTER TABLE "_appearance_v" ALTER COLUMN "version_blocks_article_feed" SET DATA TYPE "public"."enum__appearance_v_version_blocks_article_feed" USING "version_blocks_article_feed"::"public"."enum__appearance_v_version_blocks_article_feed";
  ALTER TABLE "pages_locales" DROP COLUMN "band_title";
  ALTER TABLE "_pages_v_locales" DROP COLUMN "version_band_title";`)
}
