import {
  BlocksFeature,
  EXPERIMENTAL_TableFeature,
  FixedToolbarFeature,
  HeadingFeature,
  LinkFeature,
  lexicalEditor,
} from '@payloadcms/richtext-lexical'
import type { Block } from 'payload'

/** A video in the text: YouTube or Vimeo, loaded only when the visitor clicks, like the video block. */
export const TextVideo: Block = {
  slug: 'textVideo',
  interfaceName: 'TextVideoBlock',
  labels: { singular: 'Video', plural: 'Videoer' },
  fields: [
    { name: 'url', type: 'text', required: true, label: 'YouTube- eller Vimeo-adresse' },
    { name: 'title', type: 'text', label: 'Hva videoen viser (for skjermlesere)' },
  ],
}

/** Standard rik-tekst: overskrifter h2–h5, lister, lenker (også internt), sitat, tabell, bilder og video. */
export const richTextEditor = lexicalEditor({
  features: ({ defaultFeatures }) => [
    ...defaultFeatures.filter((f) => !['heading', 'link'].includes(f.key)),
    HeadingFeature({ enabledHeadingSizes: ['h2', 'h3', 'h4', 'h5'] }),
    LinkFeature({ enabledCollections: ['pages', 'articles', 'documents'] }),
    EXPERIMENTAL_TableFeature(),
    BlocksFeature({ blocks: [TextVideo] }),
    FixedToolbarFeature(),
  ],
})
