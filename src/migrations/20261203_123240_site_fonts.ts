import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_appearance_fonts_text_style" AS ENUM('normal', 'italic');
  CREATE TYPE "public"."enum_appearance_fonts_display_style" AS ENUM('normal', 'italic');
  CREATE TYPE "public"."enum_appearance_fonts_accent_style" AS ENUM('normal', 'italic');
  CREATE TYPE "public"."enum__appearance_v_version_fonts_text_style" AS ENUM('normal', 'italic');
  CREATE TYPE "public"."enum__appearance_v_version_fonts_display_style" AS ENUM('normal', 'italic');
  CREATE TYPE "public"."enum__appearance_v_version_fonts_accent_style" AS ENUM('normal', 'italic');
  CREATE TABLE "site_fonts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"licensed" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"focal_x" numeric,
  	"focal_y" numeric
  );
  
  CREATE TABLE "appearance_fonts_text" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"file_id" integer,
  	"weight" varchar DEFAULT '400',
  	"style" "enum_appearance_fonts_text_style" DEFAULT 'normal'
  );
  
  CREATE TABLE "appearance_fonts_display" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"file_id" integer,
  	"weight" varchar DEFAULT '400',
  	"style" "enum_appearance_fonts_display_style" DEFAULT 'normal'
  );
  
  CREATE TABLE "appearance_fonts_accent" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"file_id" integer,
  	"weight" varchar DEFAULT '400',
  	"style" "enum_appearance_fonts_accent_style" DEFAULT 'normal'
  );
  
  CREATE TABLE "_appearance_v_version_fonts_text" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"file_id" integer,
  	"weight" varchar DEFAULT '400',
  	"style" "enum__appearance_v_version_fonts_text_style" DEFAULT 'normal',
  	"_uuid" varchar
  );
  
  CREATE TABLE "_appearance_v_version_fonts_display" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"file_id" integer,
  	"weight" varchar DEFAULT '400',
  	"style" "enum__appearance_v_version_fonts_display_style" DEFAULT 'normal',
  	"_uuid" varchar
  );
  
  CREATE TABLE "_appearance_v_version_fonts_accent" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"file_id" integer,
  	"weight" varchar DEFAULT '400',
  	"style" "enum__appearance_v_version_fonts_accent_style" DEFAULT 'normal',
  	"_uuid" varchar
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "site_fonts_id" integer;
  ALTER TABLE "appearance_fonts_text" ADD CONSTRAINT "appearance_fonts_text_file_id_site_fonts_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."site_fonts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "appearance_fonts_text" ADD CONSTRAINT "appearance_fonts_text_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."appearance"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "appearance_fonts_display" ADD CONSTRAINT "appearance_fonts_display_file_id_site_fonts_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."site_fonts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "appearance_fonts_display" ADD CONSTRAINT "appearance_fonts_display_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."appearance"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "appearance_fonts_accent" ADD CONSTRAINT "appearance_fonts_accent_file_id_site_fonts_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."site_fonts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "appearance_fonts_accent" ADD CONSTRAINT "appearance_fonts_accent_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."appearance"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_appearance_v_version_fonts_text" ADD CONSTRAINT "_appearance_v_version_fonts_text_file_id_site_fonts_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."site_fonts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_appearance_v_version_fonts_text" ADD CONSTRAINT "_appearance_v_version_fonts_text_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_appearance_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_appearance_v_version_fonts_display" ADD CONSTRAINT "_appearance_v_version_fonts_display_file_id_site_fonts_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."site_fonts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_appearance_v_version_fonts_display" ADD CONSTRAINT "_appearance_v_version_fonts_display_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_appearance_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_appearance_v_version_fonts_accent" ADD CONSTRAINT "_appearance_v_version_fonts_accent_file_id_site_fonts_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."site_fonts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_appearance_v_version_fonts_accent" ADD CONSTRAINT "_appearance_v_version_fonts_accent_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_appearance_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "site_fonts_updated_at_idx" ON "site_fonts" USING btree ("updated_at");
  CREATE INDEX "site_fonts_created_at_idx" ON "site_fonts" USING btree ("created_at");
  CREATE UNIQUE INDEX "site_fonts_filename_idx" ON "site_fonts" USING btree ("filename");
  CREATE INDEX "appearance_fonts_text_order_idx" ON "appearance_fonts_text" USING btree ("_order");
  CREATE INDEX "appearance_fonts_text_parent_id_idx" ON "appearance_fonts_text" USING btree ("_parent_id");
  CREATE INDEX "appearance_fonts_text_file_idx" ON "appearance_fonts_text" USING btree ("file_id");
  CREATE INDEX "appearance_fonts_display_order_idx" ON "appearance_fonts_display" USING btree ("_order");
  CREATE INDEX "appearance_fonts_display_parent_id_idx" ON "appearance_fonts_display" USING btree ("_parent_id");
  CREATE INDEX "appearance_fonts_display_file_idx" ON "appearance_fonts_display" USING btree ("file_id");
  CREATE INDEX "appearance_fonts_accent_order_idx" ON "appearance_fonts_accent" USING btree ("_order");
  CREATE INDEX "appearance_fonts_accent_parent_id_idx" ON "appearance_fonts_accent" USING btree ("_parent_id");
  CREATE INDEX "appearance_fonts_accent_file_idx" ON "appearance_fonts_accent" USING btree ("file_id");
  CREATE INDEX "_appearance_v_version_fonts_text_order_idx" ON "_appearance_v_version_fonts_text" USING btree ("_order");
  CREATE INDEX "_appearance_v_version_fonts_text_parent_id_idx" ON "_appearance_v_version_fonts_text" USING btree ("_parent_id");
  CREATE INDEX "_appearance_v_version_fonts_text_file_idx" ON "_appearance_v_version_fonts_text" USING btree ("file_id");
  CREATE INDEX "_appearance_v_version_fonts_display_order_idx" ON "_appearance_v_version_fonts_display" USING btree ("_order");
  CREATE INDEX "_appearance_v_version_fonts_display_parent_id_idx" ON "_appearance_v_version_fonts_display" USING btree ("_parent_id");
  CREATE INDEX "_appearance_v_version_fonts_display_file_idx" ON "_appearance_v_version_fonts_display" USING btree ("file_id");
  CREATE INDEX "_appearance_v_version_fonts_accent_order_idx" ON "_appearance_v_version_fonts_accent" USING btree ("_order");
  CREATE INDEX "_appearance_v_version_fonts_accent_parent_id_idx" ON "_appearance_v_version_fonts_accent" USING btree ("_parent_id");
  CREATE INDEX "_appearance_v_version_fonts_accent_file_idx" ON "_appearance_v_version_fonts_accent" USING btree ("file_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_site_fonts_fk" FOREIGN KEY ("site_fonts_id") REFERENCES "public"."site_fonts"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_site_fonts_id_idx" ON "payload_locked_documents_rels" USING btree ("site_fonts_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "site_fonts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "appearance_fonts_text" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "appearance_fonts_display" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "appearance_fonts_accent" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_appearance_v_version_fonts_text" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_appearance_v_version_fonts_display" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_appearance_v_version_fonts_accent" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "site_fonts" CASCADE;
  DROP TABLE "appearance_fonts_text" CASCADE;
  DROP TABLE "appearance_fonts_display" CASCADE;
  DROP TABLE "appearance_fonts_accent" CASCADE;
  DROP TABLE "_appearance_v_version_fonts_text" CASCADE;
  DROP TABLE "_appearance_v_version_fonts_display" CASCADE;
  DROP TABLE "_appearance_v_version_fonts_accent" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_site_fonts_fk";
  
  DROP INDEX "payload_locked_documents_rels_site_fonts_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "site_fonts_id";
  DROP TYPE "public"."enum_appearance_fonts_text_style";
  DROP TYPE "public"."enum_appearance_fonts_display_style";
  DROP TYPE "public"."enum_appearance_fonts_accent_style";
  DROP TYPE "public"."enum__appearance_v_version_fonts_text_style";
  DROP TYPE "public"."enum__appearance_v_version_fonts_display_style";
  DROP TYPE "public"."enum__appearance_v_version_fonts_accent_style";`)
}
