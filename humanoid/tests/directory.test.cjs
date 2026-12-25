const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');

const pages = join(__dirname, '..', 'pages');
const read = name => readFileSync(join(pages, name), 'utf8');
const about = read('about.html');

test('student portraits resolve to unique profiles and the programme counts match the tags', () => {
    const profiles = Array.from(about.matchAll(/class="member-card" id="([^"]+)">([\s\S]*?)<\/div>/g));
    const portraits = Array.from(about.matchAll(/class="team-portrait" href="#(member-[^"]+)"/g), m => m[1]);
    assert.ok(profiles.length);
    assert.deepEqual(profiles.map(m => m[1]).sort(), portraits.sort());
    assert.equal(new Set(portraits).size, portraits.length);
    const totals = Array.from(about.matchAll(/>Squad<\/span><span [^>]+>(\d+) students<\/span>/g), m => Number(m[1]));
    const counts = ['T1', 'K1'].map(line => profiles.filter(m => m[2].includes('>'+line+'</span>')).length);
    assert.deepEqual(counts, totals);
});

test('About and Connect publish the same coaching staff, roles and contacts', () => {
    const mentors = page => Array.from(page.matchAll(/<article class="mentor">[\s\S]*?<\/article>/g), m => m[0]);
    const staff = mentors(about);
    assert.ok(staff.length);
    assert.deepEqual(mentors(read('connect.html')), staff);
    for (const entry of staff) assert.match(entry, /href="mailto:([^"]+)"[^>]+><i [^>]+><\/i>\1<\/a>/);
});

test('the footer marks the same current destination as the header wherever listed', () => {
    for (const page of readdirSync(pages).filter(file => file.endsWith('.html'))) {
        const doc = read(page);
        const current = doc.match(/<a href="([^"]+)" class="tab-btn active" aria-current="page"/)[1];
        assert.equal(current, page);
        const footer = doc.match(/<ul class="footer-nav">([\s\S]+?)<\/ul>/)[1];
        for (const [, href, attrs] of footer.matchAll(/<a href="([^"]+)"([^>]*)>/g)) {
            assert.equal(attrs.includes('aria-current="page"'), href === current, page + ' ' + href);
        }
    }
});
