// Runs after `expo export -p web`. In single-page mode Expo ignores +html.tsx, so the head tags that
// iPhone Safari needs ("Add to Home Screen" icon, title, full-screen mode) are added to dist/index.html here.
// The name and colour come from app.json, so a rebrand only ever changes that one file.
import { readFileSync, writeFileSync } from 'node:fs';

const appConfig = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8'));
const { name, themeColor } = appConfig.expo.web;

/** Values go into HTML attributes, so they are escaped even though they come from our own config. */
const attribute = (value) => String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

const file = new URL('../dist/index.html', import.meta.url);
let html = readFileSync(file, 'utf8');

const tags = [
  // Newer Expo versions write theme-color themselves; add it only when missing.
  ...(html.includes('name="theme-color"') ? [] : [`<meta name="theme-color" content="${attribute(themeColor)}">`]),
  '<meta name="apple-mobile-web-app-capable" content="yes">',
  `<meta name="apple-mobile-web-app-title" content="${attribute(name)}">`,
  '<link rel="apple-touch-icon" href="/apple-touch-icon.png">',
];

if (!html.includes('apple-touch-icon')) html = html.replace('</head>', `    ${tags.join('\n    ')}\n  </head>`);
// Let the page use the whole screen on iPhones with a notch (safe areas are handled in the app).
html = html.replace('shrink-to-fit=no"', 'shrink-to-fit=no, viewport-fit=cover"');

writeFileSync(file, html);
console.log('patched dist/index.html');
