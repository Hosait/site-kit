import localFont from 'next/font/local'

// The site's typefaces, self-hosted so visitors never call Google. next/font needs literal
// options, so a new typeface means editing this file (and adding its @fontsource package, or a
// licensed woff2 in public/brand/fonts/). siteFont is the text font. Two more are optional:
//   export const displayFont = localFont({ src: [...], variable: '--font-site-display', display: 'swap' })
//   export const accentFont = localFont({ src: [...], variable: '--font-site-accent', display: 'swap' })
// A type style in site/theme.json picks one with "family": "display" or "accent".
export const siteFont = localFont({
  src: [{ path: '../node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2', weight: '100 1000', style: 'normal' }],
  variable: '--font-site',
  display: 'swap',
})
