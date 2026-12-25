// Keep the bilingual globe in sync with the public, hand-maintained team portraits.
import { readFileSync, writeFileSync } from 'node:fs';

const about = readFileSync(new URL('../pages/about.html', import.meta.url), 'utf8');
const pairs = /<span class="team-portrait__name">\s*<span lang="en">([^<]+)<\/span>\s*<span lang="zh-Hant">([^<]+)<\/span>/;
const portraits = /<a class="team-portrait"[^>]*>[\s\S]*?<\/a>/g;
const people = Array.from(about.matchAll(portraits), ([portrait]) => {
    const [, en, zh] = portrait.match(pairs) || [];
    if (!en || !zh) throw Error('Portrait missing a bilingual name.');
    return [en.trim(), zh.trim(), portrait.includes('href="#coaches"') ? 'coach' : 'student'];
});
if (!people.length || people.length !== (about.match(/class="team-portrait"/g) || []).length) {
    throw Error('Each portrait needs both names before the homepage roster can be published.');
}
const rows = people.map(pair => '    ' + JSON.stringify(pair));
writeFileSync(new URL('../assets/js/roster.js', import.meta.url),
    '// Generated from the About page by tools/roster.mjs.\nwindow.HRGRoster = [\n' + rows.join(',\n') + '\n];\n');
console.log(people.length + ' bilingual names');
