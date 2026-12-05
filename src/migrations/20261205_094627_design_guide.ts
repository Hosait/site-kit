import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_appearance_button_transform" AS ENUM('none', 'uppercase', 'lowercase', 'capitalize');
  CREATE TYPE "public"."enum_appearance_card_shadow" AS ENUM('none', 'sm', 'md', 'lg');
  CREATE TYPE "public"."enum_appearance_link_underline" AS ENUM('yes', 'no');
  CREATE TYPE "public"."enum_appearance_link_color" AS ENUM('brand', 'text');
  CREATE TYPE "public"."enum__appearance_v_version_button_transform" AS ENUM('none', 'uppercase', 'lowercase', 'capitalize');
  CREATE TYPE "public"."enum__appearance_v_version_card_shadow" AS ENUM('none', 'sm', 'md', 'lg');
  CREATE TYPE "public"."enum__appearance_v_version_link_underline" AS ENUM('yes', 'no');
  CREATE TYPE "public"."enum__appearance_v_version_link_color" AS ENUM('brand', 'text');
  CREATE TYPE "public"."enum_design_guide_rules_kind" AS ENUM('do', 'dont');
  CREATE TABLE "design_guide_rules" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"kind" "enum_design_guide_rules_kind" DEFAULT 'do' NOT NULL,
  	"text" varchar NOT NULL
  );
  
  CREATE TABLE "design_guide" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"original" jsonb,
  	"intro" varchar,
  	"notes_colors" varchar,
  	"notes_typography" varchar,
  	"notes_spacing" varchar,
  	"notes_layout" varchar,
  	"notes_components" varchar,
  	"notes_logo" varchar,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "appearance" ADD COLUMN "containers_text" varchar;
  ALTER TABLE "appearance" ADD COLUMN "containers_content" varchar;
  ALTER TABLE "appearance" ADD COLUMN "containers_wide" varchar;
  ALTER TABLE "appearance" ADD COLUMN "containers_gutter" varchar;
  ALTER TABLE "appearance" ADD COLUMN "containers_gutter_mobile" varchar;
  ALTER TABLE "appearance" ADD COLUMN "spacing_s" varchar;
  ALTER TABLE "appearance" ADD COLUMN "spacing_m" varchar;
  ALTER TABLE "appearance" ADD COLUMN "spacing_l" varchar;
  ALTER TABLE "appearance" ADD COLUMN "spacing_xl" varchar;
  ALTER TABLE "appearance" ADD COLUMN "button_padding_x" varchar;
  ALTER TABLE "appearance" ADD COLUMN "button_padding_y" varchar;
  ALTER TABLE "appearance" ADD COLUMN "button_border_width" varchar;
  ALTER TABLE "appearance" ADD COLUMN "button_weight" numeric;
  ALTER TABLE "appearance" ADD COLUMN "button_transform" "enum_appearance_button_transform";
  ALTER TABLE "appearance" ADD COLUMN "card_radius" varchar;
  ALTER TABLE "appearance" ADD COLUMN "card_border_width" varchar;
  ALTER TABLE "appearance" ADD COLUMN "card_shadow" "enum_appearance_card_shadow";
  ALTER TABLE "appearance" ADD COLUMN "link_underline" "enum_appearance_link_underline";
  ALTER TABLE "appearance" ADD COLUMN "link_color" "enum_appearance_link_color";
  ALTER TABLE "_appearance_v" ADD COLUMN "version_containers_text" varchar;
  ALTER TABLE "_appearance_v" ADD COLUMN "version_containers_content" varchar;
  ALTER TABLE "_appearance_v" ADD COLUMN "version_containers_wide" varchar;
  ALTER TABLE "_appearance_v" ADD COLUMN "version_containers_gutter" varchar;
  ALTER TABLE "_appearance_v" ADD COLUMN "version_containers_gutter_mobile" varchar;
  ALTER TABLE "_appearance_v" ADD COLUMN "version_spacing_s" varchar;
  ALTER TABLE "_appearance_v" ADD COLUMN "version_spacing_m" varchar;
  ALTER TABLE "_appearance_v" ADD COLUMN "version_spacing_l" varchar;
  ALTER TABLE "_appearance_v" ADD COLUMN "version_spacing_xl" varchar;
  ALTER TABLE "_appearance_v" ADD COLUMN "version_button_padding_x" varchar;
  ALTER TABLE "_appearance_v" ADD COLUMN "version_button_padding_y" varchar;
  ALTER TABLE "_appearance_v" ADD COLUMN "version_button_border_width" varchar;
  ALTER TABLE "_appearance_v" ADD COLUMN "version_button_weight" numeric;
  ALTER TABLE "_appearance_v" ADD COLUMN "version_button_transform" "enum__appearance_v_version_button_transform";
  ALTER TABLE "_appearance_v" ADD COLUMN "version_card_radius" varchar;
  ALTER TABLE "_appearance_v" ADD COLUMN "version_card_border_width" varchar;
  ALTER TABLE "_appearance_v" ADD COLUMN "version_card_shadow" "enum__appearance_v_version_card_shadow";
  ALTER TABLE "_appearance_v" ADD COLUMN "version_link_underline" "enum__appearance_v_version_link_underline";
  ALTER TABLE "_appearance_v" ADD COLUMN "version_link_color" "enum__appearance_v_version_link_color";
  ALTER TABLE "design_guide_rules" ADD CONSTRAINT "design_guide_rules_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."design_guide"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "design_guide_rules_order_idx" ON "design_guide_rules" USING btree ("_order");
  CREATE INDEX "design_guide_rules_parent_id_idx" ON "design_guide_rules" USING btree ("_parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "design_guide_rules" CASCADE;
  DROP TABLE "design_guide" CASCADE;
  ALTER TABLE "appearance" DROP COLUMN "containers_text";
  ALTER TABLE "appearance" DROP COLUMN "containers_content";
  ALTER TABLE "appearance" DROP COLUMN "containers_wide";
  ALTER TABLE "appearance" DROP COLUMN "containers_gutter";
  ALTER TABLE "appearance" DROP COLUMN "containers_gutter_mobile";
  ALTER TABLE "appearance" DROP COLUMN "spacing_s";
  ALTER TABLE "appearance" DROP COLUMN "spacing_m";
  ALTER TABLE "appearance" DROP COLUMN "spacing_l";
  ALTER TABLE "appearance" DROP COLUMN "spacing_xl";
  ALTER TABLE "appearance" DROP COLUMN "button_padding_x";
  ALTER TABLE "appearance" DROP COLUMN "button_padding_y";
  ALTER TABLE "appearance" DROP COLUMN "button_border_width";
  ALTER TABLE "appearance" DROP COLUMN "button_weight";
  ALTER TABLE "appearance" DROP COLUMN "button_transform";
  ALTER TABLE "appearance" DROP COLUMN "card_radius";
  ALTER TABLE "appearance" DROP COLUMN "card_border_width";
  ALTER TABLE "appearance" DROP COLUMN "card_shadow";
  ALTER TABLE "appearance" DROP COLUMN "link_underline";
  ALTER TABLE "appearance" DROP COLUMN "link_color";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_containers_text";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_containers_content";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_containers_wide";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_containers_gutter";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_containers_gutter_mobile";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_spacing_s";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_spacing_m";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_spacing_l";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_spacing_xl";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_button_padding_x";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_button_padding_y";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_button_border_width";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_button_weight";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_button_transform";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_card_radius";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_card_border_width";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_card_shadow";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_link_underline";
  ALTER TABLE "_appearance_v" DROP COLUMN "version_link_color";
  DROP TYPE "public"."enum_appearance_button_transform";
  DROP TYPE "public"."enum_appearance_card_shadow";
  DROP TYPE "public"."enum_appearance_link_underline";
  DROP TYPE "public"."enum_appearance_link_color";
  DROP TYPE "public"."enum__appearance_v_version_button_transform";
  DROP TYPE "public"."enum__appearance_v_version_card_shadow";
  DROP TYPE "public"."enum__appearance_v_version_link_underline";
  DROP TYPE "public"."enum__appearance_v_version_link_color";
  DROP TYPE "public"."enum_design_guide_rules_kind";`)
}
