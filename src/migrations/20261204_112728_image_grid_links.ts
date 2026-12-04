import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_pages_blocks_image_grid_images_link_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum__pages_v_blocks_image_grid_images_link_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum_gsections_blocks_image_grid_images_link_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum__gsections_v_blocks_image_grid_images_link_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum_page_templates_blocks_image_grid_images_link_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum_section_presets_blocks_image_grid_images_link_type" AS ENUM('reference', 'custom');
  ALTER TABLE "pages_blocks_image_grid_images" ADD COLUMN "link_type" "enum_pages_blocks_image_grid_images_link_type" DEFAULT 'reference';
  ALTER TABLE "pages_blocks_image_grid_images" ADD COLUMN "link_new_tab" boolean;
  ALTER TABLE "pages_blocks_image_grid_images" ADD COLUMN "link_url" varchar;
  ALTER TABLE "pages_blocks_image_grid_images" ADD COLUMN "link_label" varchar;
  ALTER TABLE "_pages_v_blocks_image_grid_images" ADD COLUMN "link_type" "enum__pages_v_blocks_image_grid_images_link_type" DEFAULT 'reference';
  ALTER TABLE "_pages_v_blocks_image_grid_images" ADD COLUMN "link_new_tab" boolean;
  ALTER TABLE "_pages_v_blocks_image_grid_images" ADD COLUMN "link_url" varchar;
  ALTER TABLE "_pages_v_blocks_image_grid_images" ADD COLUMN "link_label" varchar;
  ALTER TABLE "gsections_blocks_image_grid_images" ADD COLUMN "link_type" "enum_gsections_blocks_image_grid_images_link_type" DEFAULT 'reference';
  ALTER TABLE "gsections_blocks_image_grid_images" ADD COLUMN "link_new_tab" boolean;
  ALTER TABLE "gsections_blocks_image_grid_images" ADD COLUMN "link_url" varchar;
  ALTER TABLE "gsections_blocks_image_grid_images" ADD COLUMN "link_label" varchar;
  ALTER TABLE "_gsections_v_blocks_image_grid_images" ADD COLUMN "link_type" "enum__gsections_v_blocks_image_grid_images_link_type" DEFAULT 'reference';
  ALTER TABLE "_gsections_v_blocks_image_grid_images" ADD COLUMN "link_new_tab" boolean;
  ALTER TABLE "_gsections_v_blocks_image_grid_images" ADD COLUMN "link_url" varchar;
  ALTER TABLE "_gsections_v_blocks_image_grid_images" ADD COLUMN "link_label" varchar;
  ALTER TABLE "page_templates_blocks_image_grid_images" ADD COLUMN "link_type" "enum_page_templates_blocks_image_grid_images_link_type" DEFAULT 'reference';
  ALTER TABLE "page_templates_blocks_image_grid_images" ADD COLUMN "link_new_tab" boolean;
  ALTER TABLE "page_templates_blocks_image_grid_images" ADD COLUMN "link_url" varchar;
  ALTER TABLE "page_templates_blocks_image_grid_images" ADD COLUMN "link_label" varchar;
  ALTER TABLE "section_presets_blocks_image_grid_images" ADD COLUMN "link_type" "enum_section_presets_blocks_image_grid_images_link_type" DEFAULT 'reference';
  ALTER TABLE "section_presets_blocks_image_grid_images" ADD COLUMN "link_new_tab" boolean;
  ALTER TABLE "section_presets_blocks_image_grid_images" ADD COLUMN "link_url" varchar;
  ALTER TABLE "section_presets_blocks_image_grid_images" ADD COLUMN "link_label" varchar;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages_blocks_image_grid_images" DROP COLUMN "link_type";
  ALTER TABLE "pages_blocks_image_grid_images" DROP COLUMN "link_new_tab";
  ALTER TABLE "pages_blocks_image_grid_images" DROP COLUMN "link_url";
  ALTER TABLE "pages_blocks_image_grid_images" DROP COLUMN "link_label";
  ALTER TABLE "_pages_v_blocks_image_grid_images" DROP COLUMN "link_type";
  ALTER TABLE "_pages_v_blocks_image_grid_images" DROP COLUMN "link_new_tab";
  ALTER TABLE "_pages_v_blocks_image_grid_images" DROP COLUMN "link_url";
  ALTER TABLE "_pages_v_blocks_image_grid_images" DROP COLUMN "link_label";
  ALTER TABLE "gsections_blocks_image_grid_images" DROP COLUMN "link_type";
  ALTER TABLE "gsections_blocks_image_grid_images" DROP COLUMN "link_new_tab";
  ALTER TABLE "gsections_blocks_image_grid_images" DROP COLUMN "link_url";
  ALTER TABLE "gsections_blocks_image_grid_images" DROP COLUMN "link_label";
  ALTER TABLE "_gsections_v_blocks_image_grid_images" DROP COLUMN "link_type";
  ALTER TABLE "_gsections_v_blocks_image_grid_images" DROP COLUMN "link_new_tab";
  ALTER TABLE "_gsections_v_blocks_image_grid_images" DROP COLUMN "link_url";
  ALTER TABLE "_gsections_v_blocks_image_grid_images" DROP COLUMN "link_label";
  ALTER TABLE "page_templates_blocks_image_grid_images" DROP COLUMN "link_type";
  ALTER TABLE "page_templates_blocks_image_grid_images" DROP COLUMN "link_new_tab";
  ALTER TABLE "page_templates_blocks_image_grid_images" DROP COLUMN "link_url";
  ALTER TABLE "page_templates_blocks_image_grid_images" DROP COLUMN "link_label";
  ALTER TABLE "section_presets_blocks_image_grid_images" DROP COLUMN "link_type";
  ALTER TABLE "section_presets_blocks_image_grid_images" DROP COLUMN "link_new_tab";
  ALTER TABLE "section_presets_blocks_image_grid_images" DROP COLUMN "link_url";
  ALTER TABLE "section_presets_blocks_image_grid_images" DROP COLUMN "link_label";
  DROP TYPE "public"."enum_pages_blocks_image_grid_images_link_type";
  DROP TYPE "public"."enum__pages_v_blocks_image_grid_images_link_type";
  DROP TYPE "public"."enum_gsections_blocks_image_grid_images_link_type";
  DROP TYPE "public"."enum__gsections_v_blocks_image_grid_images_link_type";
  DROP TYPE "public"."enum_page_templates_blocks_image_grid_images_link_type";
  DROP TYPE "public"."enum_section_presets_blocks_image_grid_images_link_type";`)
}
