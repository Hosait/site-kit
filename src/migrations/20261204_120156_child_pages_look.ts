import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_pages_blocks_child_pages_look" AS ENUM('auto', 'cards', 'list');
  CREATE TYPE "public"."enum__pages_v_blocks_child_pages_look" AS ENUM('auto', 'cards', 'list');
  CREATE TYPE "public"."enum_gsections_blocks_child_pages_look" AS ENUM('auto', 'cards', 'list');
  CREATE TYPE "public"."enum__gsections_v_blocks_child_pages_look" AS ENUM('auto', 'cards', 'list');
  CREATE TYPE "public"."enum_page_templates_blocks_child_pages_look" AS ENUM('auto', 'cards', 'list');
  CREATE TYPE "public"."enum_section_presets_blocks_child_pages_look" AS ENUM('auto', 'cards', 'list');
  CREATE TYPE "public"."enum_appearance_blocks_child_pages" AS ENUM('cards', 'list');
  CREATE TYPE "public"."enum__appearance_v_version_blocks_child_pages" AS ENUM('cards', 'list');
  ALTER TABLE "pages_blocks_child_pages" ADD COLUMN "look" "enum_pages_blocks_child_pages_look" DEFAULT 'auto';
  ALTER TABLE "_pages_v_blocks_child_pages" ADD COLUMN "look" "enum__pages_v_blocks_child_pages_look" DEFAULT 'auto';
  ALTER TABLE "gsections_blocks_child_pages" ADD COLUMN "look" "enum_gsections_blocks_child_pages_look" DEFAULT 'auto';
  ALTER TABLE "_gsections_v_blocks_child_pages" ADD COLUMN "look" "enum__gsections_v_blocks_child_pages_look" DEFAULT 'auto';
  ALTER TABLE "page_templates_blocks_child_pages" ADD COLUMN "look" "enum_page_templates_blocks_child_pages_look" DEFAULT 'auto';
  ALTER TABLE "section_presets_blocks_child_pages" ADD COLUMN "look" "enum_section_presets_blocks_child_pages_look" DEFAULT 'auto';
  ALTER TABLE "appearance" ADD COLUMN "blocks_child_pages" "enum_appearance_blocks_child_pages";
  ALTER TABLE "_appearance_v" ADD COLUMN "version_blocks_child_pages" "enum__appearance_v_version_blocks_child_pages";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages_blocks_child_pages" DROP COLUMN "look";
  ALTER TABLE "_pages_v_blocks_child_pages" DROP COLUMN "look";
  ALTER TABLE "gsections_blocks_child_pages" DROP COLUMN "look";
  ALTER TABLE "_gsections_v_blocks_child_pages" DROP COLUMN "look";
  ALTER TABLE "page_templates_blocks_child_pages" DROP COLUMN "look";
  ALTER TABLE "section_presets_blocks_child_pages" DROP COLUMN "look";
  ALTER TABLE "appearance" DROP COLUMN "blocks_child_pages";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_blocks_child_pages";
  DROP TYPE "public"."enum_pages_blocks_child_pages_look";
  DROP TYPE "public"."enum__pages_v_blocks_child_pages_look";
  DROP TYPE "public"."enum_gsections_blocks_child_pages_look";
  DROP TYPE "public"."enum__gsections_v_blocks_child_pages_look";
  DROP TYPE "public"."enum_page_templates_blocks_child_pages_look";
  DROP TYPE "public"."enum_section_presets_blocks_child_pages_look";
  DROP TYPE "public"."enum_appearance_blocks_child_pages";
  DROP TYPE "public"."enum__appearance_v_version_blocks_child_pages";`)
}
