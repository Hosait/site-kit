import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_appearance_typography_body_transform" AS ENUM('none', 'uppercase', 'lowercase', 'capitalize');
  CREATE TYPE "public"."enum_appearance_typography_body_family" AS ENUM('text', 'display', 'accent');
  CREATE TYPE "public"."enum_appearance_typography_display_transform" AS ENUM('none', 'uppercase', 'lowercase', 'capitalize');
  CREATE TYPE "public"."enum_appearance_typography_display_family" AS ENUM('text', 'display', 'accent');
  CREATE TYPE "public"."enum_appearance_typography_h2_transform" AS ENUM('none', 'uppercase', 'lowercase', 'capitalize');
  CREATE TYPE "public"."enum_appearance_typography_h2_family" AS ENUM('text', 'display', 'accent');
  CREATE TYPE "public"."enum_appearance_typography_h3_transform" AS ENUM('none', 'uppercase', 'lowercase', 'capitalize');
  CREATE TYPE "public"."enum_appearance_typography_h3_family" AS ENUM('text', 'display', 'accent');
  CREATE TYPE "public"."enum_appearance_typography_h4_transform" AS ENUM('none', 'uppercase', 'lowercase', 'capitalize');
  CREATE TYPE "public"."enum_appearance_typography_h4_family" AS ENUM('text', 'display', 'accent');
  CREATE TYPE "public"."enum_appearance_typography_lead_transform" AS ENUM('none', 'uppercase', 'lowercase', 'capitalize');
  CREATE TYPE "public"."enum_appearance_typography_lead_family" AS ENUM('text', 'display', 'accent');
  CREATE TYPE "public"."enum_appearance_typography_eyebrow_transform" AS ENUM('none', 'uppercase', 'lowercase', 'capitalize');
  CREATE TYPE "public"."enum_appearance_typography_eyebrow_family" AS ENUM('text', 'display', 'accent');
  CREATE TYPE "public"."enum_appearance_typography_small_transform" AS ENUM('none', 'uppercase', 'lowercase', 'capitalize');
  CREATE TYPE "public"."enum_appearance_typography_small_family" AS ENUM('text', 'display', 'accent');
  CREATE TYPE "public"."enum_appearance_typography_figure_transform" AS ENUM('none', 'uppercase', 'lowercase', 'capitalize');
  CREATE TYPE "public"."enum_appearance_typography_figure_family" AS ENUM('text', 'display', 'accent');
  CREATE TYPE "public"."enum_appearance_header_layout" AS ENUM('bar', 'menu', 'centered');
  CREATE TYPE "public"."enum_appearance_motion" AS ENUM('none', 'fade');
  CREATE TYPE "public"."enum_appearance_blocks_stats" AS ENUM('ruled', 'boxed', 'plain');
  CREATE TYPE "public"."enum_appearance_blocks_article_feed" AS ENUM('cards', 'list', 'editorial');
  CREATE TYPE "public"."enum_appearance_blocks_logo_wall" AS ENUM('row', 'tiles');
  CREATE TYPE "public"."enum_appearance_blocks_cards" AS ENUM('photo', 'logo');
  CREATE TYPE "public"."enum_appearance_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__appearance_v_version_typography_body_transform" AS ENUM('none', 'uppercase', 'lowercase', 'capitalize');
  CREATE TYPE "public"."enum__appearance_v_version_typography_body_family" AS ENUM('text', 'display', 'accent');
  CREATE TYPE "public"."enum__appearance_v_version_typography_display_transform" AS ENUM('none', 'uppercase', 'lowercase', 'capitalize');
  CREATE TYPE "public"."enum__appearance_v_version_typography_display_family" AS ENUM('text', 'display', 'accent');
  CREATE TYPE "public"."enum__appearance_v_version_typography_h2_transform" AS ENUM('none', 'uppercase', 'lowercase', 'capitalize');
  CREATE TYPE "public"."enum__appearance_v_version_typography_h2_family" AS ENUM('text', 'display', 'accent');
  CREATE TYPE "public"."enum__appearance_v_version_typography_h3_transform" AS ENUM('none', 'uppercase', 'lowercase', 'capitalize');
  CREATE TYPE "public"."enum__appearance_v_version_typography_h3_family" AS ENUM('text', 'display', 'accent');
  CREATE TYPE "public"."enum__appearance_v_version_typography_h4_transform" AS ENUM('none', 'uppercase', 'lowercase', 'capitalize');
  CREATE TYPE "public"."enum__appearance_v_version_typography_h4_family" AS ENUM('text', 'display', 'accent');
  CREATE TYPE "public"."enum__appearance_v_version_typography_lead_transform" AS ENUM('none', 'uppercase', 'lowercase', 'capitalize');
  CREATE TYPE "public"."enum__appearance_v_version_typography_lead_family" AS ENUM('text', 'display', 'accent');
  CREATE TYPE "public"."enum__appearance_v_version_typography_eyebrow_transform" AS ENUM('none', 'uppercase', 'lowercase', 'capitalize');
  CREATE TYPE "public"."enum__appearance_v_version_typography_eyebrow_family" AS ENUM('text', 'display', 'accent');
  CREATE TYPE "public"."enum__appearance_v_version_typography_small_transform" AS ENUM('none', 'uppercase', 'lowercase', 'capitalize');
  CREATE TYPE "public"."enum__appearance_v_version_typography_small_family" AS ENUM('text', 'display', 'accent');
  CREATE TYPE "public"."enum__appearance_v_version_typography_figure_transform" AS ENUM('none', 'uppercase', 'lowercase', 'capitalize');
  CREATE TYPE "public"."enum__appearance_v_version_typography_figure_family" AS ENUM('text', 'display', 'accent');
  CREATE TYPE "public"."enum__appearance_v_version_header_layout" AS ENUM('bar', 'menu', 'centered');
  CREATE TYPE "public"."enum__appearance_v_version_motion" AS ENUM('none', 'fade');
  CREATE TYPE "public"."enum__appearance_v_version_blocks_stats" AS ENUM('ruled', 'boxed', 'plain');
  CREATE TYPE "public"."enum__appearance_v_version_blocks_article_feed" AS ENUM('cards', 'list', 'editorial');
  CREATE TYPE "public"."enum__appearance_v_version_blocks_logo_wall" AS ENUM('row', 'tiles');
  CREATE TYPE "public"."enum__appearance_v_version_blocks_cards" AS ENUM('photo', 'logo');
  CREATE TYPE "public"."enum__appearance_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__appearance_v_published_locale" AS ENUM('no', 'en');
  CREATE TABLE "appearance" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"colors_ink" varchar,
  	"colors_brand" varchar,
  	"colors_brand_text" varchar,
  	"colors_brand_dark" varchar,
  	"colors_tint" varchar,
  	"colors_muted" varchar,
  	"colors_highlight" varchar,
  	"colors_background" varchar,
  	"radius_button" varchar,
  	"radius_card" varchar,
  	"typography_body_size" varchar,
  	"typography_body_size_mobile" varchar,
  	"typography_body_line_height" varchar,
  	"typography_body_letter_spacing" varchar,
  	"typography_body_weight" numeric,
  	"typography_body_transform" "enum_appearance_typography_body_transform",
  	"typography_body_family" "enum_appearance_typography_body_family",
  	"typography_display_size" varchar,
  	"typography_display_size_mobile" varchar,
  	"typography_display_line_height" varchar,
  	"typography_display_letter_spacing" varchar,
  	"typography_display_weight" numeric,
  	"typography_display_transform" "enum_appearance_typography_display_transform",
  	"typography_display_family" "enum_appearance_typography_display_family",
  	"typography_h2_size" varchar,
  	"typography_h2_size_mobile" varchar,
  	"typography_h2_line_height" varchar,
  	"typography_h2_letter_spacing" varchar,
  	"typography_h2_weight" numeric,
  	"typography_h2_transform" "enum_appearance_typography_h2_transform",
  	"typography_h2_family" "enum_appearance_typography_h2_family",
  	"typography_h3_size" varchar,
  	"typography_h3_size_mobile" varchar,
  	"typography_h3_line_height" varchar,
  	"typography_h3_letter_spacing" varchar,
  	"typography_h3_weight" numeric,
  	"typography_h3_transform" "enum_appearance_typography_h3_transform",
  	"typography_h3_family" "enum_appearance_typography_h3_family",
  	"typography_h4_size" varchar,
  	"typography_h4_size_mobile" varchar,
  	"typography_h4_line_height" varchar,
  	"typography_h4_letter_spacing" varchar,
  	"typography_h4_weight" numeric,
  	"typography_h4_transform" "enum_appearance_typography_h4_transform",
  	"typography_h4_family" "enum_appearance_typography_h4_family",
  	"typography_lead_size" varchar,
  	"typography_lead_size_mobile" varchar,
  	"typography_lead_line_height" varchar,
  	"typography_lead_letter_spacing" varchar,
  	"typography_lead_weight" numeric,
  	"typography_lead_transform" "enum_appearance_typography_lead_transform",
  	"typography_lead_family" "enum_appearance_typography_lead_family",
  	"typography_eyebrow_size" varchar,
  	"typography_eyebrow_size_mobile" varchar,
  	"typography_eyebrow_line_height" varchar,
  	"typography_eyebrow_letter_spacing" varchar,
  	"typography_eyebrow_weight" numeric,
  	"typography_eyebrow_transform" "enum_appearance_typography_eyebrow_transform",
  	"typography_eyebrow_family" "enum_appearance_typography_eyebrow_family",
  	"typography_small_size" varchar,
  	"typography_small_size_mobile" varchar,
  	"typography_small_line_height" varchar,
  	"typography_small_letter_spacing" varchar,
  	"typography_small_weight" numeric,
  	"typography_small_transform" "enum_appearance_typography_small_transform",
  	"typography_small_family" "enum_appearance_typography_small_family",
  	"typography_figure_size" varchar,
  	"typography_figure_size_mobile" varchar,
  	"typography_figure_line_height" varchar,
  	"typography_figure_letter_spacing" varchar,
  	"typography_figure_weight" numeric,
  	"typography_figure_transform" "enum_appearance_typography_figure_transform",
  	"typography_figure_family" "enum_appearance_typography_figure_family",
  	"header_layout" "enum_appearance_header_layout",
  	"motion" "enum_appearance_motion",
  	"blocks_stats" "enum_appearance_blocks_stats",
  	"blocks_article_feed" "enum_appearance_blocks_article_feed",
  	"blocks_logo_wall" "enum_appearance_blocks_logo_wall",
  	"blocks_cards" "enum_appearance_blocks_cards",
  	"_status" "enum_appearance_status" DEFAULT 'draft',
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "_appearance_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_colors_ink" varchar,
  	"version_colors_brand" varchar,
  	"version_colors_brand_text" varchar,
  	"version_colors_brand_dark" varchar,
  	"version_colors_tint" varchar,
  	"version_colors_muted" varchar,
  	"version_colors_highlight" varchar,
  	"version_colors_background" varchar,
  	"version_radius_button" varchar,
  	"version_radius_card" varchar,
  	"version_typography_body_size" varchar,
  	"version_typography_body_size_mobile" varchar,
  	"version_typography_body_line_height" varchar,
  	"version_typography_body_letter_spacing" varchar,
  	"version_typography_body_weight" numeric,
  	"version_typography_body_transform" "enum__appearance_v_version_typography_body_transform",
  	"version_typography_body_family" "enum__appearance_v_version_typography_body_family",
  	"version_typography_display_size" varchar,
  	"version_typography_display_size_mobile" varchar,
  	"version_typography_display_line_height" varchar,
  	"version_typography_display_letter_spacing" varchar,
  	"version_typography_display_weight" numeric,
  	"version_typography_display_transform" "enum__appearance_v_version_typography_display_transform",
  	"version_typography_display_family" "enum__appearance_v_version_typography_display_family",
  	"version_typography_h2_size" varchar,
  	"version_typography_h2_size_mobile" varchar,
  	"version_typography_h2_line_height" varchar,
  	"version_typography_h2_letter_spacing" varchar,
  	"version_typography_h2_weight" numeric,
  	"version_typography_h2_transform" "enum__appearance_v_version_typography_h2_transform",
  	"version_typography_h2_family" "enum__appearance_v_version_typography_h2_family",
  	"version_typography_h3_size" varchar,
  	"version_typography_h3_size_mobile" varchar,
  	"version_typography_h3_line_height" varchar,
  	"version_typography_h3_letter_spacing" varchar,
  	"version_typography_h3_weight" numeric,
  	"version_typography_h3_transform" "enum__appearance_v_version_typography_h3_transform",
  	"version_typography_h3_family" "enum__appearance_v_version_typography_h3_family",
  	"version_typography_h4_size" varchar,
  	"version_typography_h4_size_mobile" varchar,
  	"version_typography_h4_line_height" varchar,
  	"version_typography_h4_letter_spacing" varchar,
  	"version_typography_h4_weight" numeric,
  	"version_typography_h4_transform" "enum__appearance_v_version_typography_h4_transform",
  	"version_typography_h4_family" "enum__appearance_v_version_typography_h4_family",
  	"version_typography_lead_size" varchar,
  	"version_typography_lead_size_mobile" varchar,
  	"version_typography_lead_line_height" varchar,
  	"version_typography_lead_letter_spacing" varchar,
  	"version_typography_lead_weight" numeric,
  	"version_typography_lead_transform" "enum__appearance_v_version_typography_lead_transform",
  	"version_typography_lead_family" "enum__appearance_v_version_typography_lead_family",
  	"version_typography_eyebrow_size" varchar,
  	"version_typography_eyebrow_size_mobile" varchar,
  	"version_typography_eyebrow_line_height" varchar,
  	"version_typography_eyebrow_letter_spacing" varchar,
  	"version_typography_eyebrow_weight" numeric,
  	"version_typography_eyebrow_transform" "enum__appearance_v_version_typography_eyebrow_transform",
  	"version_typography_eyebrow_family" "enum__appearance_v_version_typography_eyebrow_family",
  	"version_typography_small_size" varchar,
  	"version_typography_small_size_mobile" varchar,
  	"version_typography_small_line_height" varchar,
  	"version_typography_small_letter_spacing" varchar,
  	"version_typography_small_weight" numeric,
  	"version_typography_small_transform" "enum__appearance_v_version_typography_small_transform",
  	"version_typography_small_family" "enum__appearance_v_version_typography_small_family",
  	"version_typography_figure_size" varchar,
  	"version_typography_figure_size_mobile" varchar,
  	"version_typography_figure_line_height" varchar,
  	"version_typography_figure_letter_spacing" varchar,
  	"version_typography_figure_weight" numeric,
  	"version_typography_figure_transform" "enum__appearance_v_version_typography_figure_transform",
  	"version_typography_figure_family" "enum__appearance_v_version_typography_figure_family",
  	"version_header_layout" "enum__appearance_v_version_header_layout",
  	"version_motion" "enum__appearance_v_version_motion",
  	"version_blocks_stats" "enum__appearance_v_version_blocks_stats",
  	"version_blocks_article_feed" "enum__appearance_v_version_blocks_article_feed",
  	"version_blocks_logo_wall" "enum__appearance_v_version_blocks_logo_wall",
  	"version_blocks_cards" "enum__appearance_v_version_blocks_cards",
  	"version__status" "enum__appearance_v_version_status" DEFAULT 'draft',
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__appearance_v_published_locale",
  	"latest" boolean
  );
  
  CREATE INDEX "appearance__status_idx" ON "appearance" USING btree ("_status");
  CREATE INDEX "_appearance_v_version_version__status_idx" ON "_appearance_v" USING btree ("version__status");
  CREATE INDEX "_appearance_v_created_at_idx" ON "_appearance_v" USING btree ("created_at");
  CREATE INDEX "_appearance_v_updated_at_idx" ON "_appearance_v" USING btree ("updated_at");
  CREATE INDEX "_appearance_v_snapshot_idx" ON "_appearance_v" USING btree ("snapshot");
  CREATE INDEX "_appearance_v_published_locale_idx" ON "_appearance_v" USING btree ("published_locale");
  CREATE INDEX "_appearance_v_latest_idx" ON "_appearance_v" USING btree ("latest");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "appearance" CASCADE;
  DROP TABLE "_appearance_v" CASCADE;
  DROP TYPE "public"."enum_appearance_typography_body_transform";
  DROP TYPE "public"."enum_appearance_typography_body_family";
  DROP TYPE "public"."enum_appearance_typography_display_transform";
  DROP TYPE "public"."enum_appearance_typography_display_family";
  DROP TYPE "public"."enum_appearance_typography_h2_transform";
  DROP TYPE "public"."enum_appearance_typography_h2_family";
  DROP TYPE "public"."enum_appearance_typography_h3_transform";
  DROP TYPE "public"."enum_appearance_typography_h3_family";
  DROP TYPE "public"."enum_appearance_typography_h4_transform";
  DROP TYPE "public"."enum_appearance_typography_h4_family";
  DROP TYPE "public"."enum_appearance_typography_lead_transform";
  DROP TYPE "public"."enum_appearance_typography_lead_family";
  DROP TYPE "public"."enum_appearance_typography_eyebrow_transform";
  DROP TYPE "public"."enum_appearance_typography_eyebrow_family";
  DROP TYPE "public"."enum_appearance_typography_small_transform";
  DROP TYPE "public"."enum_appearance_typography_small_family";
  DROP TYPE "public"."enum_appearance_typography_figure_transform";
  DROP TYPE "public"."enum_appearance_typography_figure_family";
  DROP TYPE "public"."enum_appearance_header_layout";
  DROP TYPE "public"."enum_appearance_motion";
  DROP TYPE "public"."enum_appearance_blocks_stats";
  DROP TYPE "public"."enum_appearance_blocks_article_feed";
  DROP TYPE "public"."enum_appearance_blocks_logo_wall";
  DROP TYPE "public"."enum_appearance_blocks_cards";
  DROP TYPE "public"."enum_appearance_status";
  DROP TYPE "public"."enum__appearance_v_version_typography_body_transform";
  DROP TYPE "public"."enum__appearance_v_version_typography_body_family";
  DROP TYPE "public"."enum__appearance_v_version_typography_display_transform";
  DROP TYPE "public"."enum__appearance_v_version_typography_display_family";
  DROP TYPE "public"."enum__appearance_v_version_typography_h2_transform";
  DROP TYPE "public"."enum__appearance_v_version_typography_h2_family";
  DROP TYPE "public"."enum__appearance_v_version_typography_h3_transform";
  DROP TYPE "public"."enum__appearance_v_version_typography_h3_family";
  DROP TYPE "public"."enum__appearance_v_version_typography_h4_transform";
  DROP TYPE "public"."enum__appearance_v_version_typography_h4_family";
  DROP TYPE "public"."enum__appearance_v_version_typography_lead_transform";
  DROP TYPE "public"."enum__appearance_v_version_typography_lead_family";
  DROP TYPE "public"."enum__appearance_v_version_typography_eyebrow_transform";
  DROP TYPE "public"."enum__appearance_v_version_typography_eyebrow_family";
  DROP TYPE "public"."enum__appearance_v_version_typography_small_transform";
  DROP TYPE "public"."enum__appearance_v_version_typography_small_family";
  DROP TYPE "public"."enum__appearance_v_version_typography_figure_transform";
  DROP TYPE "public"."enum__appearance_v_version_typography_figure_family";
  DROP TYPE "public"."enum__appearance_v_version_header_layout";
  DROP TYPE "public"."enum__appearance_v_version_motion";
  DROP TYPE "public"."enum__appearance_v_version_blocks_stats";
  DROP TYPE "public"."enum__appearance_v_version_blocks_article_feed";
  DROP TYPE "public"."enum__appearance_v_version_blocks_logo_wall";
  DROP TYPE "public"."enum__appearance_v_version_blocks_cards";
  DROP TYPE "public"."enum__appearance_v_version_status";
  DROP TYPE "public"."enum__appearance_v_published_locale";`)
}
