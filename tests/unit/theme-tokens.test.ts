import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'

import theme from '../../site/theme.json'
import { themeToCss, validateTheme } from '../../src/lib/theme'
import { checkSiteStyles, tokenProblems, tokensToCss } from '../../src/lib/theme-tokens'

test('without tokens the theme CSS is only the custom properties, as before', () => {
  const css = themeToCss(validateTheme(theme))
  assert.match(css, /^:root\{[^}]*\}$/)
})

test('valid tokens pass and become CSS', () => {
  const tokens = {
    typography: {
      h2: { size: '3rem', sizeMobile: '2rem', lineHeight: '1.2', weight: 600, letterSpacing: '-0.02em', transform: 'none' },
      body: { size: '17px', lineHeight: '1.6' },
    },
    containers: { content: '70rem' },
    spacing: { m: '4rem' },
    button: { paddingX: '2rem', weight: 700, transform: 'uppercase' },
    card: { radius: '0px', shadow: 'md' },
    link: { underline: true },
    styleClasses: [{ name: 'site-quiet', label: 'Rolig' }],
  }
  assert.deepEqual(tokenProblems(tokens), [])
  const css = tokensToCss(tokens as never)
  assert.match(css, /:root\{--container-content:70rem;--space-m:4rem;\}/)
  assert.match(css, /\.t-h2,\.prose-site h2\{font-size:2rem;line-height:1\.2;font-weight:600;letter-spacing:-0\.02em;text-transform:none;\}/)
  assert.match(css, /body,\.prose-site\{font-size:17px;line-height:1\.6;\}/)
  assert.match(css, /@media \(min-width:48rem\)\{\.t-h2,\.prose-site h2\{font-size:3rem;\}\}$/)
  assert.match(css, /\.btn\{padding:0\.625rem 2rem;font-weight:700;text-transform:uppercase;\}/)
  assert.match(css, /\.kit-card\{border-radius:0px;box-shadow:0 4px/)
  assert.match(css, /main a:not\(\.btn\):not\(\.link-arrow\):not\(\.no-underline\)\{text-decoration:underline;\}/)
})

test('a size without sizeMobile applies at every width', () => {
  const css = tokensToCss({ typography: { h3: { size: '2rem' } } })
  assert.equal(css, '.t-h3,.prose-site h3{font-size:2rem;}')
})

// Rich text from the CMS (.prose-site) has its own sizes in the kit; a measured token wins there too.
test('body and heading tokens reach rich text too', () => {
  const css = tokensToCss({ typography: { body: { size: '1.7rem', lineHeight: '1.35' }, h2: { size: '3.2rem' }, h4: { size: '1.5rem' } } })
  assert.match(css, /body,\.prose-site\{font-size:1\.7rem;line-height:1\.35;\}/)
  assert.match(css, /\.t-h2,\.prose-site h2\{font-size:3\.2rem;\}/)
  assert.match(css, /\.t-h4,\.prose-site h4\{font-size:1\.5rem;\}/)
  assert.doesNotMatch(tokensToCss({ typography: { display: { size: '4rem' } } }), /prose-site/)
})

// h5 is a heading level of its own (rich text allows h2–h5), with its own style.
test('h5 is a heading style of its own, in rich text too', () => {
  assert.deepEqual(tokenProblems({ typography: { h5: { size: '1.85rem', lineHeight: '1.15', weight: 600 } } }), [])
  assert.equal(tokensToCss({ typography: { h5: { size: '1.85rem', weight: 600 } } }), '.t-h5,.prose-site h5{font-size:1.85rem;font-weight:600;}')
})

test('tokens refuse anything that could leave the style tag or is not a known value', () => {
  const problems = tokenProblems({
    typography: { h2: { size: '3rem;}</style>', weight: 650, transform: 'blink' }, h7: { size: '1rem' } },
    containers: { wide: '100vw' },
    button: { paddingX: 'calc(1px)' },
    card: { shadow: '0 0 0 red' },
    link: { underline: 'yes' },
    styleClasses: [{ name: 'hidden', label: 'x' }, { name: 'site-a', label: '' }, { name: 'site-a', label: 'A' }],
  })
  for (const expected of [
    'typography.h2.size',
    'typography.h2.weight',
    'typography.h2.transform',
    'typography.h7 is not one of',
    'containers.wide',
    'button.paddingX',
    'card.shadow',
    'link.underline',
    'styleClasses[0].name',
    'styleClasses[1].label',
    'styleClasses[2].name «site-a» is listed twice',
  ])
    assert.ok(problems.some((p) => p.startsWith(expected)), `${expected} in ${problems.join(' | ')}`)
})

test('validateTheme runs the token checks too', () => {
  const bad = { ...structuredClone(theme), typography: { h2: { size: 'big' } } }
  assert.throws(() => validateTheme(bad), /typography\.h2\.size/)
})

test('site/styles.css may not load anything from elsewhere', () => {
  assert.deepEqual(checkSiteStyles('.site-quiet { background: #faf7f2 url(/brand/paper.webp); }\n/* a note about @import */'.replace('@import', 'imports')), [])
  const cases: [string, RegExp][] = [
    ['@import "x.css";', /@import/],
    ['.a { background: url(https://evil.example/x.png) }', /url\(\) to another site/],
    ['.a { background: url(//evil.example/x.png) }', /url\(\) to another site/],
    ['.a { background: u/**/rl(//evil.example/x.png) }', /url\(\) to another site/],
    ['.a { content: "/*"; } @import "x.css"; /* */', /@import/],
    ['.a { background: image-set("a.png" 1x) }', /image-set/],
    ['.a { width: expression(alert(1)) }', /script-in-CSS/],
    ['.a { content: "\\40 import" }', /backslash/],
  ]
  for (const [css, re] of cases) assert.ok(checkSiteStyles(css).some((p) => re.test(p)), `${css} → ${checkSiteStyles(css).join(' | ')}`)
  assert.match(checkSiteStyles('a{}'.repeat(20_000)).join(' '), /larger than 50 KB/)
})

// A rebuilt site keeps the old site's typefaces: up to three (text, display, accent), each
// type style naming which one it uses. The figure style is the big number in stats.
test('a type style can name one of three font slots, and figures have their own style', () => {
  const tokens = {
    typography: {
      body: { family: 'text' },
      display: { family: 'display' },
      eyebrow: { family: 'accent', transform: 'uppercase' },
      figure: { family: 'accent', size: '4rem', weight: 400 },
    },
  }
  assert.deepEqual(tokenProblems(tokens), [])
  const css = tokensToCss(tokens as never)
  assert.match(css, /body,\.prose-site\{font-family:var\(--font-sans\);\}/)
  assert.match(css, /\.t-display\{font-family:var\(--font-display\);\}/)
  assert.match(css, /\.t-eyebrow\{font-family:var\(--font-accent\);text-transform:uppercase;\}/)
  assert.match(css, /\.t-figure\{font-family:var\(--font-accent\);font-size:4rem;font-weight:400;\}/)
})

test('a font slot must be text, display or accent, never a font name', () => {
  const problems = tokenProblems({ typography: { h2: { family: 'Comic Sans", serif; }' } } })
  assert.ok(problems.some((p) => p.startsWith('typography.h2.family must be text, display, accent')), problems.join(' | '))
})

test('the footer tone and the page title are one of their choices', () => {
  assert.deepEqual(tokenProblems({ footer: { tone: 'light' }, pageTitle: 'band' }), [])
  const problems = tokenProblems({ footer: { tone: 'pink' }, pageTitle: 'huge' } as never)
  assert.ok(problems.includes('footer.tone must be dark, light'), problems.join(' | '))
  assert.ok(problems.includes('pageTitle must be plain, band'), problems.join(' | '))
})

test('the article layout and related list are one of their choices', () => {
  assert.deepEqual(tokenProblems({ article: { layout: 'aside', related: 'hide' } }), [])
  const problems = tokenProblems({ article: { layout: 'wide', related: 'no' } } as never)
  assert.ok(problems.includes('article.layout must be stacked, aside'), problems.join(' | '))
  assert.ok(problems.includes('article.related must be show, hide'), problems.join(' | '))
})

test('the side margin is a theme setting for phones and from tablets up; without it the kit keeps 1rem and 2rem', () => {
  assert.deepEqual(tokenProblems({ containers: { gutter: '1.6875rem', gutterMobile: '1.5rem' } }), [])
  assert.deepEqual(tokenProblems({ containers: { gutter: '5vw', gutterMobile: 'calc(1rem)' } }), ['containers.gutter must be a px or rem length', 'containers.gutterMobile must be a px or rem length'])
  const css = tokensToCss({ containers: { gutter: '1.6875rem', gutterMobile: '1.5rem' } })
  assert.match(css, /:root\{[^}]*--gutter:1\.6875rem;--gutter-mobile:1\.5rem;/)
  assert.doesNotMatch(tokensToCss({ containers: { content: '70rem' } }), /--gutter/)
})

test('every page frame takes its side margin from the theme, with the old 1rem and 2rem as fallbacks', () => {
  const css = readFileSync('src/app/(frontend)/globals.css', 'utf8')
  assert.equal((css.match(/padding-inline: var\(--gutter-mobile, 1rem\)/g) ?? []).length, 3)
  assert.match(css, /\.wrap-text \{\s*padding-inline: var\(--gutter, 2rem\);\s*max-width: calc\(var\(--container-text\) \+ 2 \* var\(--gutter, 2rem\)\);/)
  assert.doesNotMatch(css, /var\(--container-text\) \+ [24]rem/)
})

test('the header bar, the logo and the space above an article are theme settings; the kit keeps its own without them', () => {
  const header = { height: '4.0625rem', heightMobile: '3.8125rem', gutter: '1.125rem', gutterMobile: '1rem', logoHeight: '1.8125rem', logoHeightMobile: '1.8125rem' }
  assert.deepEqual(tokenProblems({ header, article: { top: '1.125rem', topMobile: '1rem' } }), [])
  assert.deepEqual(tokenProblems({ header: { height: '10vh' }, article: { top: 'auto' } } as never), ['header.height must be a px or rem length', 'article.top must be a px or rem length'])
  const css = tokensToCss({ header, article: { top: '1.125rem', topMobile: '1rem', bottom: '15rem', bottomMobile: '6rem', textTop: '2.875rem', textTopMobile: '2.3125rem' } })
  assert.match(css, /--header-h:4\.0625rem;--header-h-mobile:3\.8125rem;--header-gutter:1\.125rem;--header-gutter-mobile:1rem;--logo-h:1\.8125rem;--logo-h-mobile:1\.8125rem;/)
  assert.match(css, /--article-top:1\.125rem;--article-top-mobile:1rem;--article-bottom:15rem;--article-bottom-mobile:6rem;/)
  // The space above the text, below the share links (aside layout).
  assert.match(css, /--article-text-top:2\.875rem;--article-text-top-mobile:2\.3125rem;/)
  assert.deepEqual(tokenProblems({ article: { textTop: 'auto' } } as never), ['article.textTop must be a px or rem length'])
  assert.match(readFileSync('src/components/ArticleAside.tsx', 'utf8'), /var\(--article-text-top-mobile,2rem\)[\s\S]*var\(--article-text-top,2rem\)/)
  assert.doesNotMatch(tokensToCss({ header: { layout: 'menu' } }), /--header|--logo/)
  // The bar's defaults are the old 4rem/5rem (with its 1px line) and the page gutter.
  const globals = readFileSync('src/app/(frontend)/globals.css', 'utf8')
  assert.match(globals, /\.site-header-bar \{ height: calc\(var\(--header-h-mobile, 4\.0625rem\) - 1px\); padding-inline: var\(--header-gutter-mobile, var\(--gutter-mobile, 1rem\)\); \}/)
  assert.match(globals, /\.site-header-bar \{ height: calc\(var\(--header-h, 5\.0625rem\) - 1px\); padding-inline: var\(--header-gutter, var\(--gutter, 2rem\)\); \}/)
})

test('the article title style comes after the heading styles, so it wins on titles that carry both', () => {
  const css = tokensToCss({ typography: { h3: { size: '2.668rem', lineHeight: '1.15' }, title: { size: '2.668rem', lineHeight: '1.2', family: 'text' } } })
  assert.ok(css.indexOf('.t-title{') > css.indexOf('.t-h3,'), css)
  assert.match(css, /\.t-title\{font-family:var\(--font-sans\);font-size:2\.668rem;line-height:1\.2;\}/)
  for (const file of ['src/components/ArticleAside.tsx', 'src/components/ArticleView.tsx']) assert.match(readFileSync(file, 'utf8'), /<h1 className="t-h[23] t-title mt-4">/)
})

test('links can take the text colour', () => {
  assert.deepEqual(tokenProblems({ link: { color: 'text' } }), [])
  assert.deepEqual(tokenProblems({ link: { color: 'red' } } as never), ['link.color must be text'])
  assert.match(tokensToCss({ link: { underline: true, color: 'text' } }), /main :is\(p,\.prose-site\) a:not\(\.btn\):not\(\.link-arrow\)\{color:inherit;\}/)
  assert.doesNotMatch(tokensToCss({ link: { underline: true } }), /color:inherit/)
})

test('the hero panel takes its gap, inner space, photo shape and full width on phones from the theme', () => {
  const t = { heroPanel: { gap: '1.125rem', gapMobile: '1rem', padding: '3.375rem', paddingMobile: '2rem 1.5rem 3.0625rem', ratio: '4/3', ratioMobile: '4/3', bleedMobile: true } }
  assert.deepEqual(tokenProblems(t), [])
  assert.deepEqual(tokenProblems({ heroPanel: { padding: '1rem 2rem 3rem 4rem 5rem', ratio: 'wide', bleedMobile: 'yes', gap: '5%' } } as never), [
    'heroPanel.gap must be a px or rem length',
    'heroPanel.padding must be one to four px or rem lengths',
    'heroPanel.ratio must be a width/height ratio such as 4/3',
    'heroPanel.bleedMobile must be true or false',
  ])
  assert.match(tokensToCss(t), /--hero-panel-gap:1\.125rem;--hero-panel-gap-mobile:1rem;--hero-panel-pad:3\.375rem;--hero-panel-pad-mobile:2rem 1\.5rem 3\.0625rem;--hero-panel-ratio:4\/3;--hero-panel-ratio-mobile:4\/3;--hero-panel-edge-mobile:0px;/)
  assert.doesNotMatch(tokensToCss({ heroPanel: { bleedMobile: false } }), /edge-mobile/)
  // Without the tokens the panel keeps the kit's spaces.
  const panel = readFileSync('src/blocks/HeroPanel.tsx', 'utf8')
  for (const re of [/gap-\[var\(--hero-panel-gap-mobile,0\.75rem\)\]/, /md:gap-\[var\(--hero-panel-gap,0\.75rem\)\]/, /max-md:px-\[var\(--hero-panel-edge-mobile,var\(--gutter-mobile,1rem\)\)\]/,
    /aspect-\[var\(--hero-panel-ratio-mobile,4\/3\)\]/, /md:aspect-\[var\(--hero-panel-ratio,auto\)\]/, /p-\[var\(--hero-panel-pad-mobile,2rem_1\.5rem\)\] md:p-\[var\(--hero-panel-pad,3rem_2\.5rem\)\]/]) assert.match(panel, re)
})

test('text.hyphens manual keeps the large headings from breaking words by themselves', () => {
  assert.match(tokensToCss({ text: { hyphens: 'manual' } }), /\.t-display,\.t-h2\{hyphens:manual;\}/)
  assert.doesNotMatch(tokensToCss({ text: { hyphens: 'auto' } }), /hyphens/)
  assert.deepEqual(tokenProblems({ text: { hyphens: 'none' } } as never), ['text.hyphens must be auto or manual'])
})

test('share buttons, the title lift beside the picture and text panels take their sizes from the theme, with the kit\'s as fallbacks', () => {
  const t = { article: { titleLift: '2.8125rem', shareSize: '3.125rem', shareSizeMobile: '2.8125rem', shareGap: '0.5625rem' }, panel: { padding: '1.6875rem', paddingMobile: '1rem' } }
  assert.deepEqual(tokenProblems(t), [])
  assert.deepEqual(tokenProblems({ article: { shareSize: '3em' }, panel: { padding: '5%' } } as never), ['article.shareSize must be a px or rem length', 'panel.padding must be a px or rem length'])
  assert.match(tokensToCss(t), /--article-title-lift:2\.8125rem;--share-size:3\.125rem;--share-size-mobile:2\.8125rem;--share-gap:0\.5625rem;--panel-pad:1\.6875rem;--panel-pad-mobile:1rem;/)
  const aside = readFileSync('src/components/ArticleAside.tsx', 'utf8')
  // A share button never gets smaller than a 44 px tap target, whatever the theme says.
  assert.match(aside, /size-\[max\(2\.75rem,var\(--share-size-mobile,2\.75rem\)\)\].*md:size-\[max\(2\.75rem,var\(--share-size,2\.75rem\)\)\]/)
  assert.match(aside, /md:mb-\[calc\(2\*var\(--article-title-lift,0rem\)\)\]/)
  assert.match(readFileSync('src/blocks/TextImageComponent.tsx', 'utf8'), /p-\[var\(--panel-pad-mobile,2rem\)\] md:p-\[var\(--panel-pad,2\.5rem\)\]/)
})

test('an article\'s title inset and the spaces above the title (phones) and the share buttons come from the theme; follow-us icons share their size', () => {
  const t = { article: { titleInset: '1.125rem', titleTopMobile: '1rem', shareTop: '3.375rem', shareTopMobile: '9.0625rem' } }
  assert.deepEqual(tokenProblems(t), [])
  assert.deepEqual(tokenProblems({ article: { shareTop: 'auto' } } as never), ['article.shareTop must be a px or rem length'])
  assert.match(tokensToCss(t), /--article-title-inset:1\.125rem;--article-title-top-mobile:1rem;--article-share-top:3\.375rem;--article-share-top-mobile:9\.0625rem;/)
  const aside = readFileSync('src/components/ArticleAside.tsx', 'utf8')
  // The grid's 2rem between rows is replaced, so the kit's look is unchanged without the tokens.
  assert.match(aside, /mt-\[calc\(var\(--article-title-top-mobile,2rem\)_-_2rem\)\].*md:mt-0 md:pl-\[var\(--article-title-inset,0rem\)\]/)
  assert.match(aside, /mt-\[calc\(var\(--article-share-top-mobile,2rem\)_-_2rem\)\] md:mt-\[calc\(var\(--article-share-top,2rem\)_-_2rem\)\]/)
  assert.match(readFileSync('src/blocks/extras.tsx', 'utf8'), /size-\[max\(2\.75rem,var\(--share-size-mobile,2\.75rem\)\)\].*md:size-\[max\(2\.75rem,var\(--share-size,2\.75rem\)\)\]/)
})

test('the page-title band takes its padding from the theme, with the kit\'s 2.5rem and 3.5rem as fallbacks', () => {
  assert.deepEqual(tokenProblems({ titleBand: { padding: '4.5rem', paddingMobile: '4.0625rem' } }), [])
  assert.deepEqual(tokenProblems({ titleBand: { padding: '10%' } } as never), ['titleBand.padding must be a px or rem length'])
  assert.match(tokensToCss({ titleBand: { padding: '4.5rem', paddingMobile: '4.0625rem' } }), /--title-band-pad:4\.5rem;--title-band-pad-mobile:4\.0625rem;/)
  assert.match(readFileSync('src/components/TitleBand.tsx', 'utf8'), /py-\[var\(--title-band-pad-mobile,2\.5rem\)\] text-center md:py-\[var\(--title-band-pad,3\.5rem\)\]/)
})

test('text.trimFirst takes the space above the first element of a text block; without it the heading keeps its space', () => {
  assert.match(tokensToCss({ text: { trimFirst: true } }), /\.prose-site>:first-child\{margin-top:0;\}/)
  assert.doesNotMatch(tokensToCss({ text: { trimFirst: false } }), /prose-site>:first-child/)
  assert.deepEqual(tokenProblems({ text: { trimFirst: 'yes' } } as never), ['text.trimFirst must be true or false'])
})
