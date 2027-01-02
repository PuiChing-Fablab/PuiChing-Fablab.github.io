const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');

const pages = join(__dirname, '..', 'pages');
const read = name => readFileSync(join(pages, name), 'utf8');
const about = read('about.html');

const { runInNewContext } = require('node:vm');

// Run the actual renderer with only the DOM operations used to build profiles.
function render(directory) {
    function element() {
        return {
            dataset: {}, children: [],
            setAttribute(key, value) { this[key] = value; },
            append(...children) { this.children.push(...children); },
            replaceChildren(...children) { this.children = children; }
        };
    }
    const containers = {};
    const fields = {};
    for (const key of ['lines', 'T1', 'K1', 'intro']) {
        fields[key] = element();
        fields[key].dataset.directory = key;
    }
    const document = {
        createElement: element,
        querySelector: key => containers[key] ??= element(),
        querySelectorAll: key => key === '[data-directory]' ? Object.values(fields) : [],
        addEventListener() {}
    };
    const text = (s, values) => s.replace(/\{(\w+)\}/g, (_, key) => values?.[key] ?? _);
    const window = { HRGDirectory: directory, PCMSI18n: { text } };
    runInNewContext(read('../assets/js/directory.js'), { window, document });
    return {
        fields, globe: structuredClone(window.HRGRoster),
        portraits: containers['.team-portraits'].children,
        coaches: containers['.team-coach-portraits'].children,
        staff: containers['.mentor-list'].children,
        members: containers['.member-list'].children,
        count: containers['.team-console__count'].textContent
    };
}

test('all current-team displays use one directory before animations and filters start', () => {
    for (const page of ['home.html','about.html','contact.html']) {
        const html = read(page);
        const scripts = Array.from(html.matchAll(/src="\.\.\/assets\/js\/([\w-]+)\.js[^"]*" defer/g), m => m[1]);
        const expected = ['i18n', 'roster', 'directory', 'animations', 'site'];
        assert.deepEqual(scripts.filter(name => expected.includes(name)), expected);
        assert.doesNotMatch(html, /class="(?:member-card|team-portrait|mentor)"|All \d+ students train/);
    }
    assert.match(read('home.html'), /data-directory="lines"/);
    for (const key of ['lines', 'intro', 'T1', 'K1']) assert.ok(about.includes('data-directory="'+key+'"'));
    assert.match(about, /data-squad="former"[^>]*aria-pressed="false"/);
});

test('changing a student status, line or name updates active views and preserves former profiles', async () => {
    const { roster } = await import('../tools/roster.mjs');
    const changed = structuredClone(roster);
    changed.students.push({id:'test-member', en:'Test Member', zh:'測試', avatar:'test.webp', lines:['T1'], joined:2026, status:'active'});
    const check = input => {
        const { fields, globe, portraits, members, count } = render(input);
        const active = input.students.filter(p => p.status === 'active');
        assert.equal(count, active.length);
        assert.equal(members.length, input.students.length);
        assert.deepEqual(globe.filter(p => p[2] === 'student'), active.map(p => [p.en,p.zh,'student']));
        assert.deepEqual(portraits.map(p => p.href), active.map(p => '#member-'+p.id));
        assert.equal(fields.intro.children[1].textContent, active.length+' students and '+input.coaches.length+' coaches');
        for (const line of ['K1','T1']) {
            const n = active.filter(p => p.lines.includes(line)).length;
            assert.equal(fields[line].textContent, n+' student'+(n === 1 ? '' : 's'));
        }
        for (const p of input.students) {
            const card = members.find(el => el.id === 'member-'+p.id);
            assert.equal(!!card.hidden, p.status === 'former');
            assert.equal('former' in card.dataset, p.status === 'former');
            const [image, name, chinese, badges, joined] = card.children;
            assert.ok(image.src.endsWith('/'+p.avatar));
            assert.deepEqual([name.textContent,chinese.textContent,joined.textContent], [p.en,p.zh,'Joined '+p.joined]);
            assert.deepEqual(badges.children.map(el=>el.textContent),p.lines);
        }
        return fields.lines.textContent;
    };
    check(roster);
    assert.match(check(changed), /We have \d+ students/);
    changed.students.at(-1).status = 'former';
    assert.equal(check(changed), check(roster));
    Object.assign(changed.students.at(-1), {status:'active', lines:['K1'], en:'Updated'});
    check(changed);
});

test('historical participants remain in the three original event reports', () => {
    const activities = read('activities.html');
    for (const event of ['rcap-moi', 'whrg', 'rcap']) {
        const story = activities.split('id="act-'+event+'"')[1].split('</article>')[0];
        assert.match(story, /江艾霖/);
    }
});

test('About links each coach to a profile shared with Contact, before the students', async () => {
    const { roster } = await import('../tools/roster.mjs');
    const { coaches, staff, globe } = render(roster);
    for (const html of [about, read('contact.html')]) assert.match(html, /class="mentor-list"/);
    assert.deepEqual(coaches.map(p => p.href),staff.map(p => '#'+p.id));
    assert.deepEqual(globe.filter(p => p[2] === 'coach'),roster.coaches.map(p => [p.en,p.zh,'coach']));
    for (const [i, p] of roster.coaches.entries()) {
        const [photo, detail, mail] = staff[i].children;
        assert.ok(photo.children[0].src.endsWith('/'+p.avatar));
        assert.equal(detail.children[0].textContent,p.role === 'head' ? 'Head Coach' : 'Technical Coach');
        assert.equal(detail.children[1].textContent,p.en);
        const link = mail.children[0];
        assert.equal(link.href,'mailto:'+p.email);
        assert.equal(link.children[1].children.map(n => n.textContent || n).join(''),p.email);
    }
    assert.match(about, /<section [^>]*id="coaches"[\s\S]*?<section [^>]*id="members"/);
    assert.match(about, /<nav class="section-jumps"[^>]*>\s*<a href="#coaches"[^>]*>Coaches<\/a>\s*<a href="#members"/);
    assert.doesNotMatch(about, /class="portrait-(position|controls)"/);
});

test('only the header carries site navigation and the footer keeps the crest, social links and email', () => {
    for (const page of readdirSync(pages).filter(file => file.endsWith('.html'))) {
        const doc = read(page);
        if (page === 'connect.html') {
            assert.match(doc, /location.replace\('contact.html' \+ location.search \+ location.hash\)/);
            assert.match(doc, /http-equiv="refresh" content="0; url=contact.html"/);
            continue;
        }
        assert.doesNotMatch(doc, /href="connect\.html"|>Connect(?: With Us)?</);
        assert.match(doc, /href="contact.html" class="tab-btn[^"]*"[^>]*><i [^>]+><\/i>Contact<\/a>/);
        const current = doc.match(/<a href="([^"]+)" class="tab-btn active" aria-current="page"/)[1];
        assert.equal(current, page);
        const bar = doc.match(/<footer\b[\s\S]*?<\/footer>/)[0];
        const identity = bar.match(/<a class="footer-identity" href="home.html" aria-label="PCMS-HRG home"[^>]*>([\s\S]*?)<\/a>/);
        assert.ok(identity, page);
        assert.match(identity[1], /^\s*<img [^>]*class="footer-logo">\s*$/, page);
        assert.doesNotMatch(bar, /footer-wordmark|PCMS-HRG_Wordmark\.svg/, page);
        assert.equal((bar.match(/class="footer-logo"/g) || []).length, 1, page);
        assert.doesNotMatch(bar, /<nav\b|footer-nav|footer-links/, page);
        const social = bar.match(/<div class="footer-social">([\s\S]*?)<\/div>/)[1];
        const links = Array.from(social.matchAll(/<a href="([^"]+)"[^>]*aria-label="([^"]+)"/g));
        assert.deepEqual(links.map(m => m[2]), ['Instagram', 'YouTube Channel', 'Learning Notes'], page);
        for (const [, url] of links) assert.ok(doc.split('<main')[0].includes('href="' + url + '"'), page);
        assert.match(bar, /class="footer-contact">\s*<strong[^>]*>Pui Ching Middle School \(Macau\)<\/strong>\s*<span[^>]*>Humanoid Robot Group<\/span>\s*<a href="mailto:/, page);
        assert.match(bar, /href="mailto:contact@pcms-hrg\.com"[^>]*><i [^>]*><\/i>contact@pcms-hrg\.com<\/a>/, page);
        assert.doesNotMatch(bar, /&copy;|©|footer-copy|footer-year/, page);
        const header = doc.match(/<ul class="tab-list"[^>]*>([\s\S]+?)<\/ul>/)[1];
        const destinations = Array.from(header.matchAll(/href="([a-z]+\.html)"/g), m => m[1]);
        assert.deepEqual(destinations, ['home.html','about.html','activities.html','achievements.html','contact.html','game.html'], page);
    }
});

test('the displayed address matches the mail link and the value used for copying', () => {
    const contact = read('contact.html');
    assert.match(contact, /class="team-email" href="mailto:contact@pcms-hrg\.com"/);
    for (const [html, count] of [[about,0],[contact,1]]) {
        const main = html.match(/<main\b[\s\S]*?<\/main>/)[0];
        const links = Array.from(main.matchAll(/href="mailto:([^"]+)"[^>]*>(.*?)<\/a>/g));
        assert.equal(links.length,count);
        for (const [,address,label] of links) {
            assert.equal(label.replace(/<[^>]*>/g,''),address);
        }
    }
});

test('honours open with RoboCup and link each competition to its activity', () => {
    const honours = read('achievements.html');
    const activities = read('activities.html');
    const groups = Array.from(honours.matchAll(/<article class="honour-group" id="honour-([^"]+)">([\s\S]*?)<\/article>/g));
    assert.equal(groups[0][1], 'robocup');
    assert.match(groups[0][2], /Joint 5th Place/);
    assert.equal(new Set(groups.map(m => m[1])).size, groups.length);
    for (const [, id, section] of groups) {
        assert.ok(section.includes('href="activities.html#act-' + id + '"'), id);
        assert.ok(activities.includes('id="act-' + id + '"'), id);
        assert.match(section, /class="honour-rank"/);
        assert.match(section, /class="honour-photo" src="[^"]+"/);
    }
    assert.equal(groups.length, 9);
    assert.equal(honours.match(/class="honour-rank"/g).length, 13);
});

test('the season starts with the latest competition and the school table leads with HRG', () => {
    const html = read('achievements.html');
    const [season,school] = Array.from(html.matchAll(/<tbody>([\s\S]*?)<\/tbody>/g), m=>m[1]);
    const dates = Array.from(season.matchAll(/<tr>\s*<td [^>]*>([^<]+)<\/td>/g), ([,date])=>
        Date.parse(date.replace(/–\d+/, '').replace(/^([A-Z])/, '1 $1')));
    assert.equal(dates.length,13);
    assert.ok(dates.every(Number.isFinite));
    assert.deepEqual(dates, [...dates].sort((a,b)=>b-a));
    assert.match(school.split('</tr>')[0], /PCMS-HRG/);
    assert.doesNotMatch(html, /What Comes Next|href="#next"|id="next"/);
    assert.equal(html.match(/<table class="result-table/g).length, 2);
    assert.match(html, /id="robocup-delegation"[\s\S]*?<p class="section-intro"[^>]*>[^<]*Incheon[^<]*RoboCup@Home[^<]*Humanoid Soccer League[^<]*<\/p>/);
});

test('standings keep the same columns and plain placement labels in every language', () => {
    const tables = file => Array.from(read(file).matchAll(/<table class="result-table[^"]*">([\s\S]*?)<\/table>/g), m => m[1]);
    const [season, school] = tables('achievements.html');
    const [report] = tables('activities.html');
    const results = table => Array.from(table.matchAll(/<div class="result-place" data-i18n="(\w+)">([^<]+)<\/div>/g));
    for (const [table, width, count] of [[season,5,13], [school,3,6], [report,3,6]]) {
        assert.equal(table.match(/<th scope="col"/g).length, width);
        const rows = Array.from(table.split('<tbody>')[1].matchAll(/<tr>([\s\S]*?)<\/tr>/g));
        assert.equal(rows.length, count);
        for (const [, row] of rows) assert.equal(row.match(/<td[ >]/g).length, width);
    }
    const expected = ['Joint 5th Place', '1st Place', '2nd Place', '7th Place', '8th Place', '14th Place'];
    assert.deepEqual(results(school).map(m => m[2]), expected);
    assert.deepEqual(results(report).map(m => m[2]), expected);
    assert.deepEqual(results(season).map(m => m[2]), ['1st Place', 'Joint 5th Place']);
    for (const file of ['home.html', 'about.html', 'achievements.html', 'activities.html']) {
        assert.match(read(file), /Joint 5th Place/);
        assert.doesNotMatch(read(file), /5th in the world/i);
    }
    assert.deepEqual(results(report).map(m => m[1]), results(school).map(m => m[1]));
    const labels = Array.from((season + school).matchAll(/data-i18n="(\w+)">[^<]*<strong>/g), m => m[1]);
    for (const lang of ['zh-Hant', 'de', 'it']) {
        const line = read('../assets/i18n/' + lang + '.js').split('\n')[1];
        const dictionary = JSON.parse(line.slice(line.indexOf('{'), -1));
        for (const [, key] of results(school)) assert.match(dictionary[key], /^[^<>]+$/, lang + ' ' + key);
        for (const key of labels) assert.match(dictionary[key], /<strong>[^<]+<\/strong>/, lang + ' ' + key);
    }
});

test('all entry points serve the current crest for browser tabs and home screens', () => {
    const brand = join(pages, '../assets/img/brand');
    const favicon = readFileSync(join(brand, 'favicon.svg'), 'utf8');
    assert.equal(favicon, readFileSync(join(brand, 'PCMS-HRG_Logo_White.svg'), 'utf8')
        .replace('width="1600" height="1600"', 'width="32" height="32"'));
    const ico = readFileSync(join(brand, 'favicon.ico'));
    assert.equal(ico.readUInt16LE(2), 1);
    const sizes = Array.from({ length: ico.readUInt16LE(4) }, (_, i) => {
        const offset = 6 + 16*i;
        assert.equal(ico[offset], ico[offset+1]);
        return ico[offset];
    });
    assert.deepEqual(sizes.sort(), [16,32,48]);
    const touch = readFileSync(join(brand, 'apple-touch-icon.png'));
    assert.deepEqual([touch.readUInt32BE(16), touch.readUInt32BE(20)], [180,180]);
    const files = ['../index.html', ...readdirSync(pages).filter(file => file.endsWith('.html'))];
    for (const file of files) {
        const page = read(file);
        assert.match(page, /<title[^>]*>[^<]+ — PCMS-HRG-Website<\/title>/, file);
        const icons = Array.from(page.matchAll(/<link rel="(icon|apple-touch-icon)" [^>]*href="([^"]+)"/g), m => [m[1],m[2]]);
        const prefix = file === '../index.html' ? '' : '../';
        const expected = ['favicon.ico','favicon.svg','apple-touch-icon.png'].map(name => {
            const version = createHash('sha256').update(readFileSync(join(brand, name))).digest('hex').slice(0,10);
            return [name.endsWith('.png') ? 'apple-touch-icon' : 'icon', prefix + 'assets/img/brand/' + name + '?v=' + version];
        });
        assert.deepEqual(icons, expected, file);
    }
});

test('the home, reusable SVG and interactive strands use the crest lettering and proportions', () => {
    const crest = read('../assets/img/brand/PCMS-HRG_Logo_White.svg').split('id="wordmark"')[1];
    const letters = Array.from(crest.matchAll(/translate\((\d+) 252\)" d="([^"]+)"/g), ([, x, d]) =>
        d.replace(/([MLH])(\d+)/g, (_, op, n) => op + (Number(x) - 17 + Number(n))));
    const home = read('home.html');
    const face = home.match(/<clipPath id="mark-face">([\s\S]*?)<\/clipPath>/)[1];
    const outlines = Array.from(face.matchAll(/ d="([^"]+)"/g), match => match[1]);
    const animations = read('../assets/js/animations.js');
    const paths = animations.match(/const wordmark = new Path2D\(\[([\s\S]*?)\]\.join/)[1];
    assert.equal(outlines.length, 8);
    assert.deepEqual(outlines, letters);
    const mark = read('../assets/img/brand/PCMS-HRG_Wordmark.svg');
    const scale = crest.match(/scale\([^)]+\)/)[0];
    for (const svg of [home, mark]) {
        assert.match(svg, /viewBox="0 0 1500 254"/);
        assert.ok(svg.includes(scale));
    }
    assert.match(animations, /const aspect = 1500 \/ 254/);
    assert.deepEqual(Array.from(mark.matchAll(/<path d="([^"]+)"/g), m => m[1]), outlines);
    assert.deepEqual(Array.from(paths.matchAll(/'([^']+)'/g), match => match[1]), outlines);
});

test('each competition has a distinct short label for the photo selector', () => {
    const honours = read('achievements.html');
    const labels = Array.from(honours.matchAll(/<span class="honour-short"[^>]*>([^<]+)<\/span>/g), m => m[1].trim());
    assert.equal(new Set(labels).size, (honours.match(/class="honour-group"/g) || []).length);
    assert.ok(labels.every(Boolean));
});
