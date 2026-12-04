import type { Field } from 'payload'

/**
 * Text and image: where the links go and the picture's place on phones. Old sites often show a
 * report cover with its download link under the picture, and stack the text first on phones.
 */
export const textImageOptions: Field = {
  type: 'row',
  fields: [
    {
      name: 'linksPlacement',
      type: 'select',
      label: 'Lenkene',
      defaultValue: 'text',
      options: [
        { label: 'Under teksten', value: 'text' },
        { label: 'Under bildet (bildet lenker dit også)', value: 'image' },
      ],
    },
    {
      name: 'imageOnMobile',
      type: 'select',
      label: 'Bildet på mobil',
      defaultValue: 'above',
      options: [
        { label: 'Over teksten', value: 'above' },
        { label: 'Under teksten', value: 'below' },
      ],
    },
  ],
}
