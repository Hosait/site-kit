import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_pages_blocks_image_grid_look" ADD VALUE 'square' BEFORE 'icons';
  ALTER TYPE "public"."enum__pages_v_blocks_image_grid_look" ADD VALUE 'square' BEFORE 'icons';
  ALTER TYPE "public"."enum_gsections_blocks_image_grid_look" ADD VALUE 'square' BEFORE 'icons';
  ALTER TYPE "public"."enum__gsections_v_blocks_image_grid_look" ADD VALUE 'square' BEFORE 'icons';
  ALTER TYPE "public"."enum_page_templates_blocks_image_grid_look" ADD VALUE 'square' BEFORE 'icons';
  ALTER TYPE "public"."enum_section_presets_blocks_image_grid_look" ADD VALUE 'square' BEFORE 'icons';
  ALTER TYPE "public"."enum_appearance_blocks_image_grid" ADD VALUE 'square' BEFORE 'icons';
  ALTER TYPE "public"."enum__appearance_v_version_blocks_image_grid" ADD VALUE 'square' BEFORE 'icons';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages_blocks_image_grid" ALTER COLUMN "look" SET DATA TYPE text;
  ALTER TABLE "pages_blocks_image_grid" ALTER COLUMN "look" SET DEFAULT 'auto'::text;
  DROP TYPE "public"."enum_pages_blocks_image_grid_look";
  CREATE TYPE "public"."enum_pages_blocks_image_grid_look" AS ENUM('auto', 'photos', 'icons');
  ALTER TABLE "pages_blocks_image_grid" ALTER COLUMN "look" SET DEFAULT 'auto'::"public"."enum_pages_blocks_image_grid_look";
  ALTER TABLE "pages_blocks_image_grid" ALTER COLUMN "look" SET DATA TYPE "public"."enum_pages_blocks_image_grid_look" USING "look"::"public"."enum_pages_blocks_image_grid_look";
  ALTER TABLE "_pages_v_blocks_image_grid" ALTER COLUMN "look" SET DATA TYPE text;
  ALTER TABLE "_pages_v_blocks_image_grid" ALTER COLUMN "look" SET DEFAULT 'auto'::text;
  DROP TYPE "public"."enum__pages_v_blocks_image_grid_look";
  CREATE TYPE "public"."enum__pages_v_blocks_image_grid_look" AS ENUM('auto', 'photos', 'icons');
  ALTER TABLE "_pages_v_blocks_image_grid" ALTER COLUMN "look" SET DEFAULT 'auto'::"public"."enum__pages_v_blocks_image_grid_look";
  ALTER TABLE "_pages_v_blocks_image_grid" ALTER COLUMN "look" SET DATA TYPE "public"."enum__pages_v_blocks_image_grid_look" USING "look"::"public"."enum__pages_v_blocks_image_grid_look";
  ALTER TABLE "gsections_blocks_image_grid" ALTER COLUMN "look" SET DATA TYPE text;
  ALTER TABLE "gsections_blocks_image_grid" ALTER COLUMN "look" SET DEFAULT 'auto'::text;
  DROP TYPE "public"."enum_gsections_blocks_image_grid_look";
  CREATE TYPE "public"."enum_gsections_blocks_image_grid_look" AS ENUM('auto', 'photos', 'icons');
  ALTER TABLE "gsections_blocks_image_grid" ALTER COLUMN "look" SET DEFAULT 'auto'::"public"."enum_gsections_blocks_image_grid_look";
  ALTER TABLE "gsections_blocks_image_grid" ALTER COLUMN "look" SET DATA TYPE "public"."enum_gsections_blocks_image_grid_look" USING "look"::"public"."enum_gsections_blocks_image_grid_look";
  ALTER TABLE "_gsections_v_blocks_image_grid" ALTER COLUMN "look" SET DATA TYPE text;
  ALTER TABLE "_gsections_v_blocks_image_grid" ALTER COLUMN "look" SET DEFAULT 'auto'::text;
  DROP TYPE "public"."enum__gsections_v_blocks_image_grid_look";
  CREATE TYPE "public"."enum__gsections_v_blocks_image_grid_look" AS ENUM('auto', 'photos', 'icons');
  ALTER TABLE "_gsections_v_blocks_image_grid" ALTER COLUMN "look" SET DEFAULT 'auto'::"public"."enum__gsections_v_blocks_image_grid_look";
  ALTER TABLE "_gsections_v_blocks_image_grid" ALTER COLUMN "look" SET DATA TYPE "public"."enum__gsections_v_blocks_image_grid_look" USING "look"::"public"."enum__gsections_v_blocks_image_grid_look";
  ALTER TABLE "page_templates_blocks_image_grid" ALTER COLUMN "look" SET DATA TYPE text;
  ALTER TABLE "page_templates_blocks_image_grid" ALTER COLUMN "look" SET DEFAULT 'auto'::text;
  DROP TYPE "public"."enum_page_templates_blocks_image_grid_look";
  CREATE TYPE "public"."enum_page_templates_blocks_image_grid_look" AS ENUM('auto', 'photos', 'icons');
  ALTER TABLE "page_templates_blocks_image_grid" ALTER COLUMN "look" SET DEFAULT 'auto'::"public"."enum_page_templates_blocks_image_grid_look";
  ALTER TABLE "page_templates_blocks_image_grid" ALTER COLUMN "look" SET DATA TYPE "public"."enum_page_templates_blocks_image_grid_look" USING "look"::"public"."enum_page_templates_blocks_image_grid_look";
  ALTER TABLE "section_presets_blocks_image_grid" ALTER COLUMN "look" SET DATA TYPE text;
  ALTER TABLE "section_presets_blocks_image_grid" ALTER COLUMN "look" SET DEFAULT 'auto'::text;
  DROP TYPE "public"."enum_section_presets_blocks_image_grid_look";
  CREATE TYPE "public"."enum_section_presets_blocks_image_grid_look" AS ENUM('auto', 'photos', 'icons');
  ALTER TABLE "section_presets_blocks_image_grid" ALTER COLUMN "look" SET DEFAULT 'auto'::"public"."enum_section_presets_blocks_image_grid_look";
  ALTER TABLE "section_presets_blocks_image_grid" ALTER COLUMN "look" SET DATA TYPE "public"."enum_section_presets_blocks_image_grid_look" USING "look"::"public"."enum_section_presets_blocks_image_grid_look";
  ALTER TABLE "appearance" ALTER COLUMN "blocks_image_grid" SET DATA TYPE text;
  DROP TYPE "public"."enum_appearance_blocks_image_grid";
  CREATE TYPE "public"."enum_appearance_blocks_image_grid" AS ENUM('photos', 'icons');
  ALTER TABLE "appearance" ALTER COLUMN "blocks_image_grid" SET DATA TYPE "public"."enum_appearance_blocks_image_grid" USING "blocks_image_grid"::"public"."enum_appearance_blocks_image_grid";
  ALTER TABLE "_appearance_v" ALTER COLUMN "version_blocks_image_grid" SET DATA TYPE text;
  DROP TYPE "public"."enum__appearance_v_version_blocks_image_grid";
  CREATE TYPE "public"."enum__appearance_v_version_blocks_image_grid" AS ENUM('photos', 'icons');
  ALTER TABLE "_appearance_v" ALTER COLUMN "version_blocks_image_grid" SET DATA TYPE "public"."enum__appearance_v_version_blocks_image_grid" USING "version_blocks_image_grid"::"public"."enum__appearance_v_version_blocks_image_grid";`)
}
