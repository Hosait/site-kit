import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_pages_blocks_video_layout" AS ENUM('wide', 'beside');
  CREATE TYPE "public"."enum__pages_v_blocks_video_layout" AS ENUM('wide', 'beside');
  CREATE TYPE "public"."enum_gsections_blocks_video_layout" AS ENUM('wide', 'beside');
  CREATE TYPE "public"."enum__gsections_v_blocks_video_layout" AS ENUM('wide', 'beside');
  CREATE TYPE "public"."enum_page_templates_blocks_video_layout" AS ENUM('wide', 'beside');
  CREATE TYPE "public"."enum_section_presets_blocks_video_layout" AS ENUM('wide', 'beside');
  ALTER TABLE "pages_blocks_video" ADD COLUMN "rich_text" jsonb;
  ALTER TABLE "pages_blocks_video" ADD COLUMN "tags" varchar;
  ALTER TABLE "pages_blocks_video" ADD COLUMN "layout" "enum_pages_blocks_video_layout" DEFAULT 'wide';
  ALTER TABLE "pages" ADD COLUMN "back_link" boolean;
  ALTER TABLE "_pages_v_blocks_video" ADD COLUMN "rich_text" jsonb;
  ALTER TABLE "_pages_v_blocks_video" ADD COLUMN "tags" varchar;
  ALTER TABLE "_pages_v_blocks_video" ADD COLUMN "layout" "enum__pages_v_blocks_video_layout" DEFAULT 'wide';
  ALTER TABLE "_pages_v" ADD COLUMN "version_back_link" boolean;
  ALTER TABLE "gsections_blocks_video" ADD COLUMN "rich_text" jsonb;
  ALTER TABLE "gsections_blocks_video" ADD COLUMN "tags" varchar;
  ALTER TABLE "gsections_blocks_video" ADD COLUMN "layout" "enum_gsections_blocks_video_layout" DEFAULT 'wide';
  ALTER TABLE "_gsections_v_blocks_video" ADD COLUMN "rich_text" jsonb;
  ALTER TABLE "_gsections_v_blocks_video" ADD COLUMN "tags" varchar;
  ALTER TABLE "_gsections_v_blocks_video" ADD COLUMN "layout" "enum__gsections_v_blocks_video_layout" DEFAULT 'wide';
  ALTER TABLE "page_templates_blocks_video" ADD COLUMN "rich_text" jsonb;
  ALTER TABLE "page_templates_blocks_video" ADD COLUMN "tags" varchar;
  ALTER TABLE "page_templates_blocks_video" ADD COLUMN "layout" "enum_page_templates_blocks_video_layout" DEFAULT 'wide';
  ALTER TABLE "section_presets_blocks_video" ADD COLUMN "rich_text" jsonb;
  ALTER TABLE "section_presets_blocks_video" ADD COLUMN "tags" varchar;
  ALTER TABLE "section_presets_blocks_video" ADD COLUMN "layout" "enum_section_presets_blocks_video_layout" DEFAULT 'wide';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages_blocks_video" DROP COLUMN "rich_text";
  ALTER TABLE "pages_blocks_video" DROP COLUMN "tags";
  ALTER TABLE "pages_blocks_video" DROP COLUMN "layout";
  ALTER TABLE "pages" DROP COLUMN "back_link";
  ALTER TABLE "_pages_v_blocks_video" DROP COLUMN "rich_text";
  ALTER TABLE "_pages_v_blocks_video" DROP COLUMN "tags";
  ALTER TABLE "_pages_v_blocks_video" DROP COLUMN "layout";
  ALTER TABLE "_pages_v" DROP COLUMN "version_back_link";
  ALTER TABLE "gsections_blocks_video" DROP COLUMN "rich_text";
  ALTER TABLE "gsections_blocks_video" DROP COLUMN "tags";
  ALTER TABLE "gsections_blocks_video" DROP COLUMN "layout";
  ALTER TABLE "_gsections_v_blocks_video" DROP COLUMN "rich_text";
  ALTER TABLE "_gsections_v_blocks_video" DROP COLUMN "tags";
  ALTER TABLE "_gsections_v_blocks_video" DROP COLUMN "layout";
  ALTER TABLE "page_templates_blocks_video" DROP COLUMN "rich_text";
  ALTER TABLE "page_templates_blocks_video" DROP COLUMN "tags";
  ALTER TABLE "page_templates_blocks_video" DROP COLUMN "layout";
  ALTER TABLE "section_presets_blocks_video" DROP COLUMN "rich_text";
  ALTER TABLE "section_presets_blocks_video" DROP COLUMN "tags";
  ALTER TABLE "section_presets_blocks_video" DROP COLUMN "layout";
  DROP TYPE "public"."enum_pages_blocks_video_layout";
  DROP TYPE "public"."enum__pages_v_blocks_video_layout";
  DROP TYPE "public"."enum_gsections_blocks_video_layout";
  DROP TYPE "public"."enum__gsections_v_blocks_video_layout";
  DROP TYPE "public"."enum_page_templates_blocks_video_layout";
  DROP TYPE "public"."enum_section_presets_blocks_video_layout";`)
}
