import * as migration_20261011_111848_initial from './20261011_111848_initial';
import * as migration_20261011_114117_stats_without_consent_off from './20261011_114117_stats_without_consent_off';
import * as migration_20261012_050628_site_settings_no_brand_defaults from './20261012_050628_site_settings_no_brand_defaults';
import * as migration_20261016_190445_forms_retention from './20261016_190445_forms_retention';
import * as migration_20261115_111150_section_settings from './20261115_111150_section_settings';
import * as migration_20261115_120137_more_blocks from './20261115_120137_more_blocks';
import * as migration_20261115_122639_reusable_content from './20261115_122639_reusable_content';
import * as migration_20261115_125636_editorial_workflow from './20261115_125636_editorial_workflow';
import * as migration_20261115_125638_editorial_existing_users from './20261115_125638_editorial_existing_users';
import * as migration_20261115_133523_visual_editor_simple_mode from './20261115_133523_visual_editor_simple_mode';
import * as migration_20261115_134735_freeform_section from './20261115_134735_freeform_section';
import * as migration_20261203_111907_block_looks from './20261203_111907_block_looks';
import * as migration_20261203_121928_appearance_global from './20261203_121928_appearance_global';
import * as migration_20261203_123240_site_fonts from './20261203_123240_site_fonts';
import * as migration_20261203_132225_ai_requests from './20261203_132225_ai_requests';
import * as migration_20261203_153816_frame_options from './20261203_153816_frame_options';
import * as migration_20261203_164647_cta_social_form from './20261203_164647_cta_social_form';
import * as migration_20261203_173233_plan_records from './20261203_173233_plan_records';
import * as migration_20261203_175805_video_text_back_link from './20261203_175805_video_text_back_link';
import * as migration_20261203_184246_footer_look from './20261203_184246_footer_look';
import * as migration_20261203_190651_story_gallery_text_panel_band from './20261203_190651_story_gallery_text_panel_band';
import * as migration_20261203_192323_article_image_shape from './20261203_192323_article_image_shape';
import * as migration_20261203_204802_article_title_style from './20261203_204802_article_title_style';
import * as migration_20261203_212522_article_pinned from './20261203_212522_article_pinned';
import * as migration_20261204_043348_text_image_links_and_mobile from './20261204_043348_text_image_links_and_mobile';
import * as migration_20261204_052515_image_grid_look from './20261204_052515_image_grid_look';
import * as migration_20261204_065618_move_checklist from './20261204_065618_move_checklist';
import * as migration_20261204_071155_article_card_image from './20261204_071155_article_card_image';
import * as migration_20261204_071900_site_settings_drafts from './20261204_071900_site_settings_drafts';
import * as migration_20261204_073401_site_mcp from './20261204_073401_site_mcp';
import * as migration_20261204_075240_page_contents_facts_hero from './20261204_075240_page_contents_facts_hero';
import * as migration_20261204_080503_releases from './20261204_080503_releases';
import * as migration_20261204_092140_site_settings_title from './20261204_092140_site_settings_title';
import * as migration_20261204_111735_settings_approval from './20261204_111735_settings_approval';
import * as migration_20261204_113415_image_grid_links from './20261204_113415_image_grid_links';
import * as migration_20261204_120156_child_pages_look from './20261204_120156_child_pages_look';
import * as migration_20261204_124240_contents_intro from './20261204_124240_contents_intro';
import * as migration_20261204_153435_rich_text_h5 from './20261204_153435_rich_text_h5';
import * as migration_20261205_084650_kit_reports from './20261205_084650_kit_reports';
import * as migration_20261205_094627_design_guide from './20261205_094627_design_guide';
import * as migration_20261205_123644_eyebrow_link from './20261205_123644_eyebrow_link';
import * as migration_20261206_125927_image_grid_square from './20261206_125927_image_grid_square';

export const migrations = [
  {
    up: migration_20261011_111848_initial.up,
    down: migration_20261011_111848_initial.down,
    name: '20261011_111848_initial',
  },
  {
    up: migration_20261011_114117_stats_without_consent_off.up,
    down: migration_20261011_114117_stats_without_consent_off.down,
    name: '20261011_114117_stats_without_consent_off',
  },
  {
    up: migration_20261012_050628_site_settings_no_brand_defaults.up,
    down: migration_20261012_050628_site_settings_no_brand_defaults.down,
    name: '20261012_050628_site_settings_no_brand_defaults',
  },
  {
    up: migration_20261016_190445_forms_retention.up,
    down: migration_20261016_190445_forms_retention.down,
    name: '20261016_190445_forms_retention',
  },
  {
    up: migration_20261115_111150_section_settings.up,
    down: migration_20261115_111150_section_settings.down,
    name: '20261115_111150_section_settings',
  },
  {
    up: migration_20261115_120137_more_blocks.up,
    down: migration_20261115_120137_more_blocks.down,
    name: '20261115_120137_more_blocks',
  },
  {
    up: migration_20261115_122639_reusable_content.up,
    down: migration_20261115_122639_reusable_content.down,
    name: '20261115_122639_reusable_content',
  },
  {
    up: migration_20261115_125636_editorial_workflow.up,
    down: migration_20261115_125636_editorial_workflow.down,
    name: '20261115_125636_editorial_workflow',
  },
  {
    up: migration_20261115_125638_editorial_existing_users.up,
    down: migration_20261115_125638_editorial_existing_users.down,
    name: '20261115_125638_editorial_existing_users',
  },
  {
    up: migration_20261115_133523_visual_editor_simple_mode.up,
    down: migration_20261115_133523_visual_editor_simple_mode.down,
    name: '20261115_133523_visual_editor_simple_mode',
  },
  {
    up: migration_20261115_134735_freeform_section.up,
    down: migration_20261115_134735_freeform_section.down,
    name: '20261115_134735_freeform_section',
  },
  {
    up: migration_20261203_111907_block_looks.up,
    down: migration_20261203_111907_block_looks.down,
    name: '20261203_111907_block_looks',
  },
  {
    up: migration_20261203_121928_appearance_global.up,
    down: migration_20261203_121928_appearance_global.down,
    name: '20261203_121928_appearance_global',
  },
  {
    up: migration_20261203_123240_site_fonts.up,
    down: migration_20261203_123240_site_fonts.down,
    name: '20261203_123240_site_fonts',
  },
  {
    up: migration_20261203_132225_ai_requests.up,
    down: migration_20261203_132225_ai_requests.down,
    name: '20261203_132225_ai_requests',
  },
  {
    up: migration_20261203_153816_frame_options.up,
    down: migration_20261203_153816_frame_options.down,
    name: '20261203_153816_frame_options',
  },
  {
    up: migration_20261203_164647_cta_social_form.up,
    down: migration_20261203_164647_cta_social_form.down,
    name: '20261203_164647_cta_social_form',
  },
  {
    up: migration_20261203_173233_plan_records.up,
    down: migration_20261203_173233_plan_records.down,
    name: '20261203_173233_plan_records',
  },
  {
    up: migration_20261203_175805_video_text_back_link.up,
    down: migration_20261203_175805_video_text_back_link.down,
    name: '20261203_175805_video_text_back_link',
  },
  {
    up: migration_20261203_184246_footer_look.up,
    down: migration_20261203_184246_footer_look.down,
    name: '20261203_184246_footer_look',
  },
  {
    up: migration_20261203_190651_story_gallery_text_panel_band.up,
    down: migration_20261203_190651_story_gallery_text_panel_band.down,
    name: '20261203_190651_story_gallery_text_panel_band',
  },
  {
    up: migration_20261203_192323_article_image_shape.up,
    down: migration_20261203_192323_article_image_shape.down,
    name: '20261203_192323_article_image_shape',
  },
  {
    up: migration_20261203_204802_article_title_style.up,
    down: migration_20261203_204802_article_title_style.down,
    name: '20261203_204802_article_title_style',
  },
  {
    up: migration_20261203_212522_article_pinned.up,
    down: migration_20261203_212522_article_pinned.down,
    name: '20261203_212522_article_pinned',
  },
  {
    up: migration_20261204_043348_text_image_links_and_mobile.up,
    down: migration_20261204_043348_text_image_links_and_mobile.down,
    name: '20261204_043348_text_image_links_and_mobile',
  },
  {
    up: migration_20261204_052515_image_grid_look.up,
    down: migration_20261204_052515_image_grid_look.down,
    name: '20261204_052515_image_grid_look',
  },
  {
    up: migration_20261204_065618_move_checklist.up,
    down: migration_20261204_065618_move_checklist.down,
    name: '20261204_065618_move_checklist',
  },
  {
    up: migration_20261204_071155_article_card_image.up,
    down: migration_20261204_071155_article_card_image.down,
    name: '20261204_071155_article_card_image',
  },
  {
    up: migration_20261204_071900_site_settings_drafts.up,
    down: migration_20261204_071900_site_settings_drafts.down,
    name: '20261204_071900_site_settings_drafts',
  },
  {
    up: migration_20261204_073401_site_mcp.up,
    down: migration_20261204_073401_site_mcp.down,
    name: '20261204_073401_site_mcp',
  },
  {
    up: migration_20261204_075240_page_contents_facts_hero.up,
    down: migration_20261204_075240_page_contents_facts_hero.down,
    name: '20261204_075240_page_contents_facts_hero',
  },
  {
    up: migration_20261204_080503_releases.up,
    down: migration_20261204_080503_releases.down,
    name: '20261204_080503_releases',
  },
  {
    up: migration_20261204_092140_site_settings_title.up,
    down: migration_20261204_092140_site_settings_title.down,
    name: '20261204_092140_site_settings_title',
  },
  {
    up: migration_20261204_111735_settings_approval.up,
    down: migration_20261204_111735_settings_approval.down,
    name: '20261204_111735_settings_approval',
  },
  {
    up: migration_20261204_113415_image_grid_links.up,
    down: migration_20261204_113415_image_grid_links.down,
    name: '20261204_113415_image_grid_links',
  },
  {
    up: migration_20261204_120156_child_pages_look.up,
    down: migration_20261204_120156_child_pages_look.down,
    name: '20261204_120156_child_pages_look',
  },
  {
    up: migration_20261204_124240_contents_intro.up,
    down: migration_20261204_124240_contents_intro.down,
    name: '20261204_124240_contents_intro',
  },
  {
    up: migration_20261204_153435_rich_text_h5.up,
    down: migration_20261204_153435_rich_text_h5.down,
    name: '20261204_153435_rich_text_h5',
  },
  {
    up: migration_20261205_084650_kit_reports.up,
    down: migration_20261205_084650_kit_reports.down,
    name: '20261205_084650_kit_reports',
  },
  {
    up: migration_20261205_094627_design_guide.up,
    down: migration_20261205_094627_design_guide.down,
    name: '20261205_094627_design_guide',
  },
  {
    up: migration_20261205_123644_eyebrow_link.up,
    down: migration_20261205_123644_eyebrow_link.down,
    name: '20261205_123644_eyebrow_link',
  },
  {
    up: migration_20261206_125927_image_grid_square.up,
    down: migration_20261206_125927_image_grid_square.down,
    name: '20261206_125927_image_grid_square'
  },
];
