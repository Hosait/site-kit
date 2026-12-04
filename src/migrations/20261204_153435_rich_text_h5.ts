import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_appearance_typography_h5_transform" AS ENUM('none', 'uppercase', 'lowercase', 'capitalize');
  CREATE TYPE "public"."enum_appearance_typography_h5_family" AS ENUM('text', 'display', 'accent');
  CREATE TYPE "public"."enum__appearance_v_version_typography_h5_transform" AS ENUM('none', 'uppercase', 'lowercase', 'capitalize');
  CREATE TYPE "public"."enum__appearance_v_version_typography_h5_family" AS ENUM('text', 'display', 'accent');
  ALTER TABLE "appearance" ADD COLUMN "typography_h5_size" varchar;
  ALTER TABLE "appearance" ADD COLUMN "typography_h5_size_mobile" varchar;
  ALTER TABLE "appearance" ADD COLUMN "typography_h5_line_height" varchar;
  ALTER TABLE "appearance" ADD COLUMN "typography_h5_letter_spacing" varchar;
  ALTER TABLE "appearance" ADD COLUMN "typography_h5_weight" numeric;
  ALTER TABLE "appearance" ADD COLUMN "typography_h5_transform" "enum_appearance_typography_h5_transform";
  ALTER TABLE "appearance" ADD COLUMN "typography_h5_family" "enum_appearance_typography_h5_family";
  ALTER TABLE "_appearance_v" ADD COLUMN "version_typography_h5_size" varchar;
  ALTER TABLE "_appearance_v" ADD COLUMN "version_typography_h5_size_mobile" varchar;
  ALTER TABLE "_appearance_v" ADD COLUMN "version_typography_h5_line_height" varchar;
  ALTER TABLE "_appearance_v" ADD COLUMN "version_typography_h5_letter_spacing" varchar;
  ALTER TABLE "_appearance_v" ADD COLUMN "version_typography_h5_weight" numeric;
  ALTER TABLE "_appearance_v" ADD COLUMN "version_typography_h5_transform" "enum__appearance_v_version_typography_h5_transform";
  ALTER TABLE "_appearance_v" ADD COLUMN "version_typography_h5_family" "enum__appearance_v_version_typography_h5_family";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "appearance" DROP COLUMN "typography_h5_size";
  ALTER TABLE "appearance" DROP COLUMN "typography_h5_size_mobile";
  ALTER TABLE "appearance" DROP COLUMN "typography_h5_line_height";
  ALTER TABLE "appearance" DROP COLUMN "typography_h5_letter_spacing";
  ALTER TABLE "appearance" DROP COLUMN "typography_h5_weight";
  ALTER TABLE "appearance" DROP COLUMN "typography_h5_transform";
  ALTER TABLE "appearance" DROP COLUMN "typography_h5_family";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_typography_h5_size";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_typography_h5_size_mobile";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_typography_h5_line_height";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_typography_h5_letter_spacing";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_typography_h5_weight";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_typography_h5_transform";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_typography_h5_family";
  DROP TYPE "public"."enum_appearance_typography_h5_transform";
  DROP TYPE "public"."enum_appearance_typography_h5_family";
  DROP TYPE "public"."enum__appearance_v_version_typography_h5_transform";
  DROP TYPE "public"."enum__appearance_v_version_typography_h5_family";`)
}
