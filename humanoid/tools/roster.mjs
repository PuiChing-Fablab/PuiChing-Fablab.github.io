// Optional read-only check. The browser reads the same file directly.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const window = {};
runInNewContext(readFileSync(new URL('../assets/js/roster.js', import.meta.url), 'utf8'), { window });
export const roster = structuredClone(window.HRGDirectory);
const { coaches, students } = roster;
const ids = new Set();
for (const person of [...coaches, ...students]) {
    const { id, en, zh, avatar } = person;
    assert.match(id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.ok(!ids.has(id), 'Duplicate id: ' + id);
    ids.add(id);
    assert.ok(en?.trim() && zh?.trim(), 'Missing bilingual name: ' + id);
    assert.match(avatar, /^[^/?#]+\.webp(?:\?v=[a-z0-9]+)?$/i);
    const file = new URL('../assets/img/avatars/thumb/' + avatar.split('?')[0], import.meta.url);
    assert.ok(existsSync(file), 'Missing thumbnail: ' + avatar);
}
for (const { id, role, email } of coaches) {
    assert.ok(['head', 'technical'].includes(role), 'Invalid role: ' + id);
    assert.match(email, /^[^\s@]+@[^\s@]+\.[^\s@]+$/);
}
for (const { id, joined, status, lines } of students) {
    assert.ok(['active', 'former'].includes(status), 'Invalid status: ' + id);
    assert.ok(Number.isInteger(joined) && joined >= 2025, 'Invalid year: ' + id);
    assert.ok(lines.length && new Set(lines).size === lines.length &&
        lines.every(line => line === 'K1' || line === 'T1'), 'Invalid programme: ' + id);
}
if (import.meta.main) console.log('Validated ' + ids.size + ' public profiles.');
