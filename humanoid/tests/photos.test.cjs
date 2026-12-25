const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync, readdirSync, existsSync} = require('node:fs');
const {join} = require('node:path');

const root = join(__dirname,'..');
const read = file => readFileSync(join(root,file),'utf8');
const generated = (file, key) => JSON.parse(read('assets/js/'+file+'.js').split('window.'+key+' = ')[1].trim().replace(/;$/,''));
const home = read('pages/home.html');
const about = read('pages/about.html');

test('globe pairs match all public coach and student portraits', () => {
    const names = generated('roster', 'HRGRoster');
    const portraits = Array.from(about.matchAll(/class="team-portrait"[^>]*aria-label="([^"]+)"/g), m=>m[1]);
    assert.ok(portraits.length);
    assert.equal(new Set(portraits).size, portraits.length);
    assert.deepEqual(names.map(p=>p.join(' · ')), portraits);
    assert.match(home,/assets\/js\/roster.js/);
    for (const [,zh] of names) assert.ok(existsSync(join(root,'assets/img/avatars/thumb',zh+'.webp')),zh);
});

test('all published event photos have a preview and an original', () => {
    const gallery = read('pages/activities.html');
    const photos = generated('photos','HRGPhotos');
    const figures = Array.from(gallery.matchAll(/<figure class="gallery-item\b[^>]*>[\s\S]*?<\/figure>/g), m=>m[0]);
    const expected = new Set();
    for (const figure of figures) {
        const original = figure.match(/data-(?:original|full)="\.\.\/assets\/img\/events\/([^"?]+)/)[1];
        const preview = figure.match(/<img [^>]*?\bsrc="\.\.\/assets\/img\/events\/([^"?]+)/)[1];
        assert.doesNotMatch(original,/\/thumb\//);
        assert.equal(preview, original.replace(/\/([^/]+)\.\w+$/,'/thumb/$1.webp'));
        for (const file of [original,preview]) assert.ok(existsSync(join(root,'assets/img/events',file)),file);
        expected.add(preview);
    }
    assert.ok(expected.size);
    assert.deepEqual(photos.map(([path])=>path), [...expected]);
    for (const [,w,h] of photos) assert.ok(w>0 && h>0 && Math.max(w,h)<=960);
});

test('one banner per slide and valid local image references across pages', () => {
    const slides = Array.from(home.matchAll(/<img (?:data-)?src="\.\.\/assets\/img\/brand\/banners\/([^"]+)"/g), m=>m[1]);
    const folder = 'assets/img/brand/banners';
    assert.equal(slides.length,9);
    assert.deepEqual(slides,readdirSync(join(root,folder)).filter(f=>!f.startsWith('.')).sort());
    for (const page of readdirSync(join(root,'pages')).filter(p=>p.endsWith('.html'))) {
        const html = read('pages/'+page);
        assert.doesNotMatch(html,/brand\/(?:hero-|網站橫幅)/);
        if (html.includes('data-event-photo=')) assert.match(html,/assets\/js\/photos.js/);
        for (const [,file] of html.matchAll(/"\.\.\/(assets\/img\/[^"?]+)[?"]/g)) {
            assert.ok(existsSync(join(root,file)),page+' '+file);
        }
    }
});
