import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_pages_blocks_facts_look" AS ENUM('auto', 'box', 'row');
  CREATE TYPE "public"."enum__pages_v_blocks_facts_look" AS ENUM('auto', 'box', 'row');
  CREATE TYPE "public"."enum_gsections_blocks_facts_look" AS ENUM('auto', 'box', 'row');
  CREATE TYPE "public"."enum__gsections_v_blocks_facts_look" AS ENUM('auto', 'box', 'row');
  CREATE TYPE "public"."enum_page_templates_blocks_facts_look" AS ENUM('auto', 'box', 'row');
  CREATE TYPE "public"."enum_section_presets_blocks_facts_look" AS ENUM('auto', 'box', 'row');
  CREATE TYPE "public"."enum_appearance_blocks_facts" AS ENUM('box', 'row');
  CREATE TYPE "public"."enum__appearance_v_version_blocks_facts" AS ENUM('box', 'row');
  ALTER TYPE "public"."enum_pages_blocks_hero_variant" ADD VALUE 'aside' BEFORE 'wordmark';
  ALTER TYPE "public"."enum__pages_v_blocks_hero_variant" ADD VALUE 'aside' BEFORE 'wordmark';
  ALTER TYPE "public"."enum_gsections_blocks_hero_variant" ADD VALUE 'aside' BEFORE 'wordmark';
  ALTER TYPE "public"."enum__gsections_v_blocks_hero_variant" ADD VALUE 'aside' BEFORE 'wordmark';
  ALTER TYPE "public"."enum_page_templates_blocks_hero_variant" ADD VALUE 'aside' BEFORE 'wordmark';
  ALTER TYPE "public"."enum_section_presets_blocks_hero_variant" ADD VALUE 'aside' BEFORE 'wordmark';
  ALTER TABLE "pages_blocks_facts" ADD COLUMN "look" "enum_pages_blocks_facts_look" DEFAULT 'auto';
  ALTER TABLE "pages" ADD COLUMN "hide_band" boolean;
  ALTER TABLE "pages" ADD COLUMN "contents" boolean;
  ALTER TABLE "_pages_v_blocks_facts" ADD COLUMN "look" "enum__pages_v_blocks_facts_look" DEFAULT 'auto';
  ALTER TABLE "_pages_v" ADD COLUMN "version_hide_band" boolean;
  ALTER TABLE "_pages_v" ADD COLUMN "version_contents" boolean;
  ALTER TABLE "gsections_blocks_facts" ADD COLUMN "look" "enum_gsections_blocks_facts_look" DEFAULT 'auto';
  ALTER TABLE "_gsections_v_blocks_facts" ADD COLUMN "look" "enum__gsections_v_blocks_facts_look" DEFAULT 'auto';
  ALTER TABLE "page_templates_blocks_facts" ADD COLUMN "look" "enum_page_templates_blocks_facts_look" DEFAULT 'auto';
  ALTER TABLE "section_presets_blocks_facts" ADD COLUMN "look" "enum_section_presets_blocks_facts_look" DEFAULT 'auto';
  ALTER TABLE "appearance" ADD COLUMN "blocks_facts" "enum_appearance_blocks_facts";
  ALTER TABLE "_appearance_v" ADD COLUMN "version_blocks_facts" "enum__appearance_v_version_blocks_facts";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages_blocks_hero" ALTER COLUMN "variant" SET DATA TYPE text;
  ALTER TABLE "pages_blocks_hero" ALTER COLUMN "variant" SET DEFAULT 'text'::text;
  DROP TYPE "public"."enum_pages_blocks_hero_variant";
  CREATE TYPE "public"."enum_pages_blocks_hero_variant" AS ENUM('text', 'image', 'split', 'panel', 'wordmark');
  ALTER TABLE "pages_blocks_hero" ALTER COLUMN "variant" SET DEFAULT 'text'::"public"."enum_pages_blocks_hero_variant";
  ALTER TABLE "pages_blocks_hero" ALTER COLUMN "variant" SET DATA TYPE "public"."enum_pages_blocks_hero_variant" USING "variant"::"public"."enum_pages_blocks_hero_variant";
  ALTER TABLE "_pages_v_blocks_hero" ALTER COLUMN "variant" SET DATA TYPE text;
  ALTER TABLE "_pages_v_blocks_hero" ALTER COLUMN "variant" SET DEFAULT 'text'::text;
  DROP TYPE "public"."enum__pages_v_blocks_hero_variant";
  CREATE TYPE "public"."enum__pages_v_blocks_hero_variant" AS ENUM('text', 'image', 'split', 'panel', 'wordmark');
  ALTER TABLE "_pages_v_blocks_hero" ALTER COLUMN "variant" SET DEFAULT 'text'::"public"."enum__pages_v_blocks_hero_variant";
  ALTER TABLE "_pages_v_blocks_hero" ALTER COLUMN "variant" SET DATA TYPE "public"."enum__pages_v_blocks_hero_variant" USING "variant"::"public"."enum__pages_v_blocks_hero_variant";
  ALTER TABLE "gsections_blocks_hero" ALTER COLUMN "variant" SET DATA TYPE text;
  ALTER TABLE "gsections_blocks_hero" ALTER COLUMN "variant" SET DEFAULT 'text'::text;
  DROP TYPE "public"."enum_gsections_blocks_hero_variant";
  CREATE TYPE "public"."enum_gsections_blocks_hero_variant" AS ENUM('text', 'image', 'split', 'panel', 'wordmark');
  ALTER TABLE "gsections_blocks_hero" ALTER COLUMN "variant" SET DEFAULT 'text'::"public"."enum_gsections_blocks_hero_variant";
  ALTER TABLE "gsections_blocks_hero" ALTER COLUMN "variant" SET DATA TYPE "public"."enum_gsections_blocks_hero_variant" USING "variant"::"public"."enum_gsections_blocks_hero_variant";
  ALTER TABLE "_gsections_v_blocks_hero" ALTER COLUMN "variant" SET DATA TYPE text;
  ALTER TABLE "_gsections_v_blocks_hero" ALTER COLUMN "variant" SET DEFAULT 'text'::text;
  DROP TYPE "public"."enum__gsections_v_blocks_hero_variant";
  CREATE TYPE "public"."enum__gsections_v_blocks_hero_variant" AS ENUM('text', 'image', 'split', 'panel', 'wordmark');
  ALTER TABLE "_gsections_v_blocks_hero" ALTER COLUMN "variant" SET DEFAULT 'text'::"public"."enum__gsections_v_blocks_hero_variant";
  ALTER TABLE "_gsections_v_blocks_hero" ALTER COLUMN "variant" SET DATA TYPE "public"."enum__gsections_v_blocks_hero_variant" USING "variant"::"public"."enum__gsections_v_blocks_hero_variant";
  ALTER TABLE "page_templates_blocks_hero" ALTER COLUMN "variant" SET DATA TYPE text;
  ALTER TABLE "page_templates_blocks_hero" ALTER COLUMN "variant" SET DEFAULT 'text'::text;
  DROP TYPE "public"."enum_page_templates_blocks_hero_variant";
  CREATE TYPE "public"."enum_page_templates_blocks_hero_variant" AS ENUM('text', 'image', 'split', 'panel', 'wordmark');
  ALTER TABLE "page_templates_blocks_hero" ALTER COLUMN "variant" SET DEFAULT 'text'::"public"."enum_page_templates_blocks_hero_variant";
  ALTER TABLE "page_templates_blocks_hero" ALTER COLUMN "variant" SET DATA TYPE "public"."enum_page_templates_blocks_hero_variant" USING "variant"::"public"."enum_page_templates_blocks_hero_variant";
  ALTER TABLE "section_presets_blocks_hero" ALTER COLUMN "variant" SET DATA TYPE text;
  ALTER TABLE "section_presets_blocks_hero" ALTER COLUMN "variant" SET DEFAULT 'text'::text;
  DROP TYPE "public"."enum_section_presets_blocks_hero_variant";
  CREATE TYPE "public"."enum_section_presets_blocks_hero_variant" AS ENUM('text', 'image', 'split', 'panel', 'wordmark');
  ALTER TABLE "section_presets_blocks_hero" ALTER COLUMN "variant" SET DEFAULT 'text'::"public"."enum_section_presets_blocks_hero_variant";
  ALTER TABLE "section_presets_blocks_hero" ALTER COLUMN "variant" SET DATA TYPE "public"."enum_section_presets_blocks_hero_variant" USING "variant"::"public"."enum_section_presets_blocks_hero_variant";
  ALTER TABLE "pages_blocks_facts" DROP COLUMN "look";
  ALTER TABLE "pages" DROP COLUMN "hide_band";
  ALTER TABLE "pages" DROP COLUMN "contents";
  ALTER TABLE "_pages_v_blocks_facts" DROP COLUMN "look";
  ALTER TABLE "_pages_v" DROP COLUMN "version_hide_band";
  ALTER TABLE "_pages_v" DROP COLUMN "version_contents";
  ALTER TABLE "gsections_blocks_facts" DROP COLUMN "look";
  ALTER TABLE "_gsections_v_blocks_facts" DROP COLUMN "look";
  ALTER TABLE "page_templates_blocks_facts" DROP COLUMN "look";
  ALTER TABLE "section_presets_blocks_facts" DROP COLUMN "look";
  ALTER TABLE "appearance" DROP COLUMN "blocks_facts";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_blocks_facts";
  DROP TYPE "public"."enum_pages_blocks_facts_look";
  DROP TYPE "public"."enum__pages_v_blocks_facts_look";
  DROP TYPE "public"."enum_gsections_blocks_facts_look";
  DROP TYPE "public"."enum__gsections_v_blocks_facts_look";
  DROP TYPE "public"."enum_page_templates_blocks_facts_look";
  DROP TYPE "public"."enum_section_presets_blocks_facts_look";
  DROP TYPE "public"."enum_appearance_blocks_facts";
  DROP TYPE "public"."enum__appearance_v_version_blocks_facts";`)
}
