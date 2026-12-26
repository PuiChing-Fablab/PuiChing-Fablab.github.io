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

test('About links each coach to their profile and introduces coaches before students', () => {
    const links = Array.from(about.matchAll(/class="team-portrait" href="#(coach-[^"]+)"/g), m => m[1]);
    const profiles = Array.from(about.matchAll(/<article id="(coach-[^"]+)" class="mentor">/g), m => m[1]);
    assert.equal(new Set(links).size, 3);
    assert.deepEqual(links, profiles);
    assert.match(about, /<section [^>]*id="coaches"[\s\S]*?<section [^>]*id="members"/);
    assert.match(about, /<nav class="section-jumps"[^>]*>\s*<a href="#coaches"[^>]*>Coaches<\/a>\s*<a href="#members"/);
    assert.doesNotMatch(about, /class="portrait-(position|controls)"/);
});

test('About and Contact publish the same coaching staff, roles and contacts', () => {
    const mentors = page => Array.from(page.replace(/ id="coach-[^"]+"/g, '').matchAll(/<article class="mentor">[\s\S]*?<\/article>/g), m => m[0]);
    const staff = mentors(about);
    assert.ok(staff.length);
    assert.deepEqual(mentors(read('contact.html')), staff);
});

test('the footer marks the same current destination as the header wherever listed', () => {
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
        assert.match(doc, /<a class="footer-identity" href="home.html"[^>]*>\s*<img [^>]*class="footer-logo">\s*<span>PCMS-HRG<\/span>\s*<\/a>/);
        const footer = doc.match(/<ul class="footer-nav">([\s\S]+?)<\/ul>/)[1];
        for (const [, href, attrs] of footer.matchAll(/<a href="([^"]+)"([^>]*)>/g)) {
            assert.equal(attrs.includes('aria-current="page"'), href === current, page + ' ' + href);
        }
    }
});

test('the displayed address matches the mail link and the value used for copying', () => {
    const contact = read('contact.html');
    assert.match(contact, /class="team-email" href="mailto:contact@pcms-hrg\.com"/);
    for (const [html, count] of [[about,3],[contact,4]]) {
        const links = Array.from(html.matchAll(/href="mailto:([^"]+)"[^>]*>(.*?)<\/a>/g));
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
    assert.match(groups[0][2], /Joint 5th in the world/);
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

test('each result has a distinct emblem and the two record tables retain their context', () => {
    const html = read('achievements.html');
    const results = html.split('<div class="honour-result ').slice(1);
    const icons = results.map(block => {
        const icon = block.match(/<svg class="honour-insignia"[^>]*aria-hidden="true"[^>]*>([\s\S]*?)<\/svg>/)[1];
        for (const [,id] of icon.matchAll(/<use href="#([^"]+)"/g)) assert.ok(html.includes('id="'+id+'"'));
        return icon;
    });
    assert.equal(new Set(icons).size, 13);
    assert.doesNotMatch(html, /What Comes Next|href="#next"|id="next"/);
    assert.equal(html.match(/<table class="result-table/g).length, 2);
    assert.match(html, /id="robocup-delegation"[\s\S]*?<p class="section-intro"[^>]*>[^<]*Incheon[^<]*RoboCup@Home[^<]*Humanoid Soccer League[^<]*<\/p>/);
});

test('the site entry points and each page identify the same website and offer both icon formats', () => {
    const files = ['../index.html', ...readdirSync(pages).filter(file => file.endsWith('.html'))];
    for (const file of files) {
        const page = read(file);
        assert.match(page, /<title[^>]*>[^<]+ — PCMS-HRG-Website<\/title>/, file);
        const icons = Array.from(page.matchAll(/<link rel="icon" [^>]*href="([^"]+)"/g), m => m[1]);
        const prefix = file === '../index.html' ? '' : '../';
        assert.deepEqual(icons.sort(), ['ico', 'svg'].map(ext => prefix + 'assets/img/brand/favicon.' + ext), file);
        for (const icon of icons) assert.ok(readFileSync(join(pages, prefix ? '' : '..', icon)).length);
    }
});

test('each competition has a distinct short label for the photo selector', () => {
    const honours = read('achievements.html');
    const labels = Array.from(honours.matchAll(/<span class="honour-short"[^>]*>([^<]+)<\/span>/g), m => m[1].trim());
    assert.equal(new Set(labels).size, (honours.match(/class="honour-group"/g) || []).length);
    assert.ok(labels.every(Boolean));
});
