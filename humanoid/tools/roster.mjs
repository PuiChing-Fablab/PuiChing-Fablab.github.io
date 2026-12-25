// Keep the bilingual globe in sync with the public, hand-maintained team portraits.
import { readFileSync, writeFileSync } from 'node:fs';

const about = readFileSync(new URL('../pages/about.html', import.meta.url), 'utf8');
const pairs = /<span class="team-portrait__name">\s*<span lang="en">([^<]+)<\/span>\s*<span lang="zh-Hant">([^<]+)<\/span>/g;
const people = Array.from(about.matchAll(pairs), ([, en, zh]) => [en.trim(), zh.trim()]);
if (!people.length || people.length !== (about.match(/class="team-portrait"/g) || []).length) {
    throw Error('Each portrait needs both names before the homepage roster can be published.');
}
const rows = people.map(pair => '    ' + JSON.stringify(pair));
writeFileSync(new URL('../assets/js/roster.js', import.meta.url),
    '// Generated from the About page by tools/roster.mjs.\nwindow.HRGRoster = [\n' + rows.join(',\n') + '\n];\n');
console.log(people.length + ' bilingual names');
