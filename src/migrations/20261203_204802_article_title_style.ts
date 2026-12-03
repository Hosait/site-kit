import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_appearance_typography_title_transform" AS ENUM('none', 'uppercase', 'lowercase', 'capitalize');
  CREATE TYPE "public"."enum_appearance_typography_title_family" AS ENUM('text', 'display', 'accent');
  CREATE TYPE "public"."enum__appearance_v_version_typography_title_transform" AS ENUM('none', 'uppercase', 'lowercase', 'capitalize');
  CREATE TYPE "public"."enum__appearance_v_version_typography_title_family" AS ENUM('text', 'display', 'accent');
  ALTER TABLE "appearance" ADD COLUMN "typography_title_size" varchar;
  ALTER TABLE "appearance" ADD COLUMN "typography_title_size_mobile" varchar;
  ALTER TABLE "appearance" ADD COLUMN "typography_title_line_height" varchar;
  ALTER TABLE "appearance" ADD COLUMN "typography_title_letter_spacing" varchar;
  ALTER TABLE "appearance" ADD COLUMN "typography_title_weight" numeric;
  ALTER TABLE "appearance" ADD COLUMN "typography_title_transform" "enum_appearance_typography_title_transform";
  ALTER TABLE "appearance" ADD COLUMN "typography_title_family" "enum_appearance_typography_title_family";
  ALTER TABLE "_appearance_v" ADD COLUMN "version_typography_title_size" varchar;
  ALTER TABLE "_appearance_v" ADD COLUMN "version_typography_title_size_mobile" varchar;
  ALTER TABLE "_appearance_v" ADD COLUMN "version_typography_title_line_height" varchar;
  ALTER TABLE "_appearance_v" ADD COLUMN "version_typography_title_letter_spacing" varchar;
  ALTER TABLE "_appearance_v" ADD COLUMN "version_typography_title_weight" numeric;
  ALTER TABLE "_appearance_v" ADD COLUMN "version_typography_title_transform" "enum__appearance_v_version_typography_title_transform";
  ALTER TABLE "_appearance_v" ADD COLUMN "version_typography_title_family" "enum__appearance_v_version_typography_title_family";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "appearance" DROP COLUMN "typography_title_size";
  ALTER TABLE "appearance" DROP COLUMN "typography_title_size_mobile";
  ALTER TABLE "appearance" DROP COLUMN "typography_title_line_height";
  ALTER TABLE "appearance" DROP COLUMN "typography_title_letter_spacing";
  ALTER TABLE "appearance" DROP COLUMN "typography_title_weight";
  ALTER TABLE "appearance" DROP COLUMN "typography_title_transform";
  ALTER TABLE "appearance" DROP COLUMN "typography_title_family";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_typography_title_size";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_typography_title_size_mobile";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_typography_title_line_height";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_typography_title_letter_spacing";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_typography_title_weight";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_typography_title_transform";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_typography_title_family";
  DROP TYPE "public"."enum_appearance_typography_title_transform";
  DROP TYPE "public"."enum_appearance_typography_title_family";
  DROP TYPE "public"."enum__appearance_v_version_typography_title_transform";
  DROP TYPE "public"."enum__appearance_v_version_typography_title_family";`)
}
