import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_appearance_article_image" AS ENUM('natural', 'portrait');
  CREATE TYPE "public"."enum__appearance_v_version_article_image" AS ENUM('natural', 'portrait');
  ALTER TABLE "appearance" ADD COLUMN "article_image" "enum_appearance_article_image";
  ALTER TABLE "_appearance_v" ADD COLUMN "version_article_image" "enum__appearance_v_version_article_image";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "appearance" DROP COLUMN "article_image";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_article_image";
  DROP TYPE "public"."enum_appearance_article_image";
  DROP TYPE "public"."enum__appearance_v_version_article_image";`)
}
