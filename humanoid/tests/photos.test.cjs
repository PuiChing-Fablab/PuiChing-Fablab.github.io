const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync, readdirSync, existsSync} = require('node:fs');
const {join} = require('node:path');

const root = join(__dirname,'..');
const read = file => readFileSync(join(root,file),'utf8');
const generated = (file, key) => JSON.parse(read('assets/js/'+file+'.js').split('window.'+key+' = ')[1].trim().replace(/;$/,''));
const home = read('pages/home.html');
const about = read('pages/about.html');

test('page headers, footers, team displays and metadata use the white crest', () => {
    const crest = 'assets/img/brand/PCMS-HRG_Logo_White.svg';
    assert.match(read(crest), /<circle\b[^>]*fill="#ffffff"/i);
    for (const file of readdirSync(join(root, 'pages')).filter(name => name.endsWith('.html'))) {
        const page = read('pages/' + file);
        if (!page.includes('class="brand-link"')) continue;
        for (const role of ['brand-logo', 'footer-logo']) {
            const image = page.match(new RegExp('<img [^>]*class="[^"]*\\b' + role + '\\b[^"]*"[^>]*>'));
            assert.ok(image?.[0].includes('src="../' + crest + '"'), file + ' ' + role);
        }
        assert.doesNotMatch(page, /PCMS-HRG_Logo\.svg/, file);
    }
    assert.ok(home.includes('class="orbit-emblem"><img src="../' + crest + '"'));
    assert.ok(about.split('class="portrait-focus"')[1].split('</a>')[0].includes(crest));
    const metadata = JSON.parse(home.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    assert.ok(metadata.logo.endsWith('/' + crest));
});

test('globe pairs match all public coach and student portraits', () => {
    const names = generated('roster', 'HRGRoster');
    const portraits = Array.from(about.matchAll(/class="team-portrait"[^>]*aria-label="([^"]+)"/g), m=>m[1]);
    assert.ok(portraits.length);
    assert.equal(new Set(portraits).size, portraits.length);
    assert.deepEqual(names.map(([en,zh])=>en+' · '+zh), portraits);
    const coaches = about.match(/<div class="team-coach-portraits">([\s\S]*?)<\/div>/)[1];
    const teachers = Array.from(coaches.matchAll(/aria-label="([^"]+)"/g), m=>m[1]);
    assert.equal(teachers.length,3);
    assert.deepEqual(names.filter(([, ,role])=>role==='coach').map(([en,zh])=>en+' · '+zh), teachers);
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

test('About training stories use photos from the published activity albums', () => {
    const published = new Set(generated('photos','HRGPhotos').map(([path])=>path));
    const stories = Array.from(about.matchAll(/<article class="training-story" id="([^"]+)">([\s\S]*?)<\/article>/g));
    assert.equal(stories.length, 2);
    const activities = read('pages/activities.html');
    for (const [,id,story] of stories) {
        assert.ok(home.includes('href="about.html#'+id+'"'));
        const report = story.match(/href="activities\.html#(act-[^"]+)"/)[1];
        assert.ok(activities.includes('id="'+report+'"'));
        const photo = story.match(/<img [^>]*?src="\.\.\/assets\/img\/events\/([^"]+)"/);
        assert.ok(photo && published.has(photo[1]), photo?.[1]);
    }
});

test('filmstrips have one tile per photo in the published order', () => {
    const albums = new Map();
    for (const [path] of generated('photos','HRGPhotos')) {
        const folder = path.split('/')[0];
        albums.set(folder,(albums.get(folder)||0)+1);
    }
    for (const [folder, count] of albums) {
        if (count<2) continue;
        const sheet = readFileSync(join(root,'assets/img/events',folder,'thumb/strip.webp'));
        // The generator writes a single lossy VP8 frame without metadata.
        assert.equal(sheet.toString('ascii',8,16),'WEBPVP8 ',folder);
        assert.equal(sheet.readUInt16LE(26)&0x3fff,208*count,folder);
        assert.equal(sheet.readUInt16LE(28)&0x3fff,132,folder);
    }
    assert.match(home,/assets\/js\/photos.js/);
});

test('one banner per slide and valid local image references across pages', () => {
    const slides = Array.from(home.matchAll(/<img (?:data-)?src="\.\.\/assets\/img\/brand\/banners\/([^"]+)"/g), m=>m[1]);
    const folder = 'assets/img/brand/banners';
    assert.deepEqual(slides.slice(0,4), [
        '10-rcap-moi-pitch.webp', '11-rcap-moi-awards.webp', '12-rcap-moi-group.webp', '13-aie-macau.webp'
    ]);
    assert.deepEqual([...slides].sort(),readdirSync(join(root,folder)).filter(f=>!f.startsWith('.')).sort());
    assert.ok(home.includes('class="hero-slide-count" aria-live="off" data-i18n-skip>01 / '+slides.length+'</span>'));
    assert.ok(home.includes('property="og:image" content="https://puiching-fablab.github.io/humanoid/'+folder+'/'+slides[0]+'"'));
    for (const page of readdirSync(join(root,'pages')).filter(p=>p.endsWith('.html'))) {
        const html = read('pages/'+page);
        assert.doesNotMatch(html,/brand\/(?:hero-|網站橫幅)/);
        if (html.includes('data-event-photo=')) assert.match(html,/assets\/js\/photos.js/);
        for (const [,file] of html.matchAll(/"\.\.\/(assets\/img\/[^"?]+)[?"]/g)) {
            assert.ok(existsSync(join(root,file)),page+' '+file);
        }
    }
});

test('both highlights sections share complete, on-demand films and link to the right reports', () => {
    const activities = read('pages/activities.html');
    const expected = ['rcap-moi', 'gdte'];
    const films = page => Array.from(page.matchAll(/<article class="video-card" id="video-([^"]+)">([\s\S]*?)<\/article>/g));
    const homeFilms = films(home);
    const library = films(activities);
    assert.deepEqual(homeFilms.map(m => m[1]), expected);
    assert.deepEqual(library.map(m => m[1]), expected);
    for (const [i, [, key, card]] of library.entries()) {
        const source = card.match(/<source src="([^"]+)"/)[1];
        const poster = card.match(/poster="([^"]+)"/)[1];
        for (const url of [source, poster]) {
            const [file, version] = url.split('?v=');
            const hash = require('node:crypto').createHash('sha256').update(readFileSync(join(root,'pages',file)));
            assert.equal(version, hash.digest('hex').slice(0,12), file);
        }
        for (const film of [card, homeFilms[i][2]]) {
            assert.match(film, /<video controls playsinline preload="none"/);
            assert.doesNotMatch(film, /\bautoplay\b/);
            assert.ok(film.includes('poster="'+poster+'"'));
            assert.ok(film.includes('<source src="'+source+'"'));
            assert.ok(film.includes('href="'+source+'" download'));
            assert.ok(film.includes('#act-'+key+'"'));
        }
        assert.ok(activities.includes('href="#video-'+key+'"'));
    }
});
