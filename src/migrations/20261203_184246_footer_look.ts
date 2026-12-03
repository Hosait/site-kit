import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_appearance_footer_layout" AS ENUM('side', 'above');
  CREATE TYPE "public"."enum_appearance_footer_bottom" AS ENUM('bar', 'line');
  CREATE TYPE "public"."enum_appearance_footer_contact" AS ENUM('show', 'hide');
  CREATE TYPE "public"."enum__appearance_v_version_footer_layout" AS ENUM('side', 'above');
  CREATE TYPE "public"."enum__appearance_v_version_footer_bottom" AS ENUM('bar', 'line');
  CREATE TYPE "public"."enum__appearance_v_version_footer_contact" AS ENUM('show', 'hide');
  ALTER TABLE "site_settings_footer_columns" ALTER COLUMN "heading" DROP NOT NULL;
  ALTER TABLE "site_settings_footer_columns" ADD COLUMN "text" jsonb;
  ALTER TABLE "appearance" ADD COLUMN "footer_layout" "enum_appearance_footer_layout";
  ALTER TABLE "appearance" ADD COLUMN "footer_bottom" "enum_appearance_footer_bottom";
  ALTER TABLE "appearance" ADD COLUMN "footer_contact" "enum_appearance_footer_contact";
  ALTER TABLE "_appearance_v" ADD COLUMN "version_footer_layout" "enum__appearance_v_version_footer_layout";
  ALTER TABLE "_appearance_v" ADD COLUMN "version_footer_bottom" "enum__appearance_v_version_footer_bottom";
  ALTER TABLE "_appearance_v" ADD COLUMN "version_footer_contact" "enum__appearance_v_version_footer_contact";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "site_settings_footer_columns" ALTER COLUMN "heading" SET NOT NULL;
  ALTER TABLE "site_settings_footer_columns" DROP COLUMN "text";
  ALTER TABLE "appearance" DROP COLUMN "footer_layout";
  ALTER TABLE "appearance" DROP COLUMN "footer_bottom";
  ALTER TABLE "appearance" DROP COLUMN "footer_contact";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_footer_layout";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_footer_bottom";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_footer_contact";
  DROP TYPE "public"."enum_appearance_footer_layout";
  DROP TYPE "public"."enum_appearance_footer_bottom";
  DROP TYPE "public"."enum_appearance_footer_contact";
  DROP TYPE "public"."enum__appearance_v_version_footer_layout";
  DROP TYPE "public"."enum__appearance_v_version_footer_bottom";
  DROP TYPE "public"."enum__appearance_v_version_footer_contact";`)
}
