import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages" ADD COLUMN "hide_band" boolean;
  ALTER TABLE "pages" ADD COLUMN "contents" boolean;
  ALTER TABLE "_pages_v" ADD COLUMN "version_hide_band" boolean;
  ALTER TABLE "_pages_v" ADD COLUMN "version_contents" boolean;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages" DROP COLUMN "hide_band";
  ALTER TABLE "pages" DROP COLUMN "contents";
  ALTER TABLE "_pages_v" DROP COLUMN "version_hide_band";
  ALTER TABLE "_pages_v" DROP COLUMN "version_contents";`)
}
