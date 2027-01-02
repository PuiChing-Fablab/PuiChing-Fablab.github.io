// Load after the public roster and before animations, filters and mail controls.
(function () {
    'use strict';

    const { coaches, students } = window.HRGDirectory;
    const active = students.filter(person => person.status === 'active');
    const former = students.filter(person => person.status === 'former');
    const onLine = line => active.filter(person => person.lines.includes(line)).length;
    const counts = { students: active.length, coaches: coaches.length, T1: onLine('T1'), K1: onLine('K1') };
    const text = window.PCMSI18n.text;
    const labels = [];

    function node(tag, className, value) {
        const el = document.createElement(tag);
        if (className) el.className = className;
        if (value) el.textContent = value;
        return el;
    }
    function avatar(person, className) {
        const image = node('img', className);
        image.width = 288;
        image.height = 384;
        image.loading = 'lazy';
        image.decoding = 'async';
        image.src = '../assets/img/avatars/thumb/' + person.avatar;
        image.alt = person.en + ' · ' + person.zh;
        return image;
    }
    function portrait(person, role) {
        const link = node('a', 'team-portrait');
        link.href = '#' + role + '-' + person.id;
        link.title = person.en + ' · ' + person.zh;
        link.setAttribute('aria-label', link.title);
        const name = node('span', 'team-portrait__name');
        const en = node('span', '', person.en);
        const zh = node('span', '', person.zh);
        en.lang = 'en';
        zh.lang = 'zh-Hant';
        name.append(en, zh);
        link.append(avatar(person), name);
        return link;
    }
    function profile(person) {
        const card = node('div', 'member-card');
        card.id = 'member-' + person.id;
        if (person.status === 'former') {
            card.dataset.former = '';
            card.hidden = true;
        }
        const lines = node('span', 'member-lines');
        for (const line of person.lines) {
            lines.append(node('span', line === 'K1' ? 'line-tag is-k1' : 'line-tag', line));
        }
        const joined = node('span', 'member-joined');
        labels.push(() => { joined.textContent = text('Joined {year}', { year: person.joined }); });
        card.append(avatar(person, 'member-avatar'), node('span', 'member-name', person.en),
            node('span', 'member-cn', person.zh), lines, joined);
        return card;
    }
    function coach(person) {
        const card = node('article', 'mentor');
        card.id = 'coach-' + person.id;
        const photo = node('div', 'mentor-photo');
        photo.append(avatar(person, 'mentor-avatar'));
        const detail = node('div');
        const role = node('p', 'mentor-role mentor-role--' + person.role);
        labels.push(() => { role.textContent = text(person.role === 'head' ? 'Head Coach' : 'Technical Coach'); });
        detail.append(role, node('h3', 'mentor-name', person.en), node('p', 'member-cn', person.zh));
        const mail = node('div', 'mail-line');
        const link = node('a', 'coach-email');
        link.href = 'mailto:' + person.email;
        const icon = node('i', 'bi bi-envelope');
        icon.setAttribute('aria-hidden', 'true');
        const address = node('span', 'mail-address');
        const [local, domain] = person.email.split('@');
        address.append(node('b', '', local), node('span', '', '@'), domain);
        link.append(icon, address);
        mail.append(link);
        card.append(photo, detail, mail);
        return card;
    }

    // No historical event records are derived from today's membership.
    const names = (people, role) => people.map(person => [person.en, person.zh, role]);
    window.HRGRoster = [...names(coaches, 'coach'), ...names(active, 'student')];
    document.querySelector('.team-coach-portraits')?.append(...coaches.map(person => portrait(person, 'coach')));
    document.querySelector('.team-portraits')?.append(...active.map(person => portrait(person, 'member')));
    document.querySelector('.mentor-list')?.append(...coaches.map(coach));
    document.querySelector('.member-list')?.append(...active.map(profile), ...former.map(profile));
    const count = document.querySelector('.team-console__count');
    if (count) count.textContent = active.length;

    function translate() {
        labels.forEach(update => update());
        document.querySelectorAll('[data-directory]').forEach(el => {
            const key = el.dataset.directory;
            if (key === 'intro') {
                const [start, end] = text('We started with three Booster T1 robots in November 2025. Today, {team} work together at Pui Ching Middle School in Macau.').split('{team}');
                el.replaceChildren(start, node('strong', '', text('{students} students and {coaches} coaches', counts)), end);
            } else if (key === 'lines') {
                el.textContent = text(counts.K1 === counts.students
                    ? 'All {students} students train on K1. {T1} also work on T1.'
                    : 'We have {students} students. {K1} train on K1 and {T1} on T1.', counts);
            } else {
                el.textContent = text(counts[key] === 1 ? '1 student' : '{n} students', { n: counts[key] });
            }
        });
    }
    translate();
    document.addEventListener('i18n:applied', translate);
})();
