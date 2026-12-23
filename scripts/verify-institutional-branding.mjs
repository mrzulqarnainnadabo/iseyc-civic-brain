import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const header = read('src/components/ui/Header.jsx');
const footer = read('src/components/ui/Footer.jsx');
const navigationCss = read('src/styles/system-navigation.css');

assert.ok(existsSync(new URL('public/iseyc-wordmark.svg', root)), 'approved ISEYC wordmark exists');
assert.match(header, /src="\/iseyc-wordmark\.svg"/, 'header uses the full approved wordmark');
assert.match(footer, /src="\/iseyc-wordmark\.svg"/, 'footer uses the full approved wordmark');
assert.doesNotMatch(footer, /src="\/iseyc-seal\.svg"/, 'footer does not substitute the seal for the full wordmark');
assert.match(header, /aria-label="NDEO — Nigeria Development and Evidence Observatory"[^>]*>NDEO<\/a>/, 'header identifies NDEO accessibly');
assert.match(footer, /Nigeria Development &amp; Evidence Observatory/, 'footer uses the NDEO product name');
assert.match(navigationCss, /@media\s*\(max-width:\s*639px\)/, 'department links leave the compact system row on mobile');
assert.match(header, /brain-system-nav__department/, 'department links retain a desktop navigation hook');
assert.match(footer, /Institutional departments/, 'department links remain available in the footer');

console.log('Civic Brain institutional branding and navigation checks passed.');
