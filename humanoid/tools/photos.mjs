// Build compact, same-aspect WebP previews. Originals stay available for the photo viewer.
// Run from any directory with Node, cwebp and ImageMagick installed.
import {execFileSync} from 'node:child_process';
import {readFileSync, writeFileSync, mkdirSync, readdirSync} from 'node:fs';
import {dirname, relative, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root = fileURLToPath(new URL('../',import.meta.url));
const images = resolve(root,'assets/img');
const events = resolve(images,'events');
const html = readFileSync(resolve(root,'pages/activities.html'),'utf8');
const files = new Set();
for (const [figure] of html.matchAll(/<figure class="gallery-item\b[^>]*>[\s\S]*?<\/figure>/g)) {
    const full = figure.match(/data-(?:full|original)="\.\.\/assets\/img\/events\/([^"?]+)/)
        || figure.match(/<img [^>]*?\bsrc="\.\.\/assets\/img\/events\/([^"?]+)/);
    if (!full) throw Error('Activity photo missing its source: ' + figure.slice(0,180));
    if (full[1].includes('/thumb/')) throw Error('Missing full image link for ' + full[1]);
    files.add(full[1]);
}
if (!files.size) throw Error('No activity photos found');
function encode(src,out,limit,quality) {
    const [w,h] = execFileSync('magick',['identify','-ping','-format','%w %h',src],{encoding:'utf8'}).split(' ').map(Number);
    const scale = Math.min(1, limit/Math.max(w,h));
    const size = [w,h].map(v=>Math.round(v*scale));
    mkdirSync(dirname(out),{recursive:true});
    execFileSync('cwebp',['-quiet','-metadata','none','-q',String(quality),'-resize',...size.map(String),src,'-o',out]);
    return size;
}
const list = [];
const strips = new Map();
for (const name of files) {
    const path = resolve(events,name);
    const preview = resolve(dirname(path),'thumb',name.split('/').pop().replace(/\.\w+$/,'.webp'));
    const [w,h] = encode(path,preview,960,81);
    list.push([relative(events,preview),w,h]);
    const dir = dirname(preview);
    if (!strips.has(dir)) strips.set(dir,[]);
    strips.get(dir).push(preview);
}
// One small contact sheet per gallery, shared by its filmstrip and homepage preview.
for (const [dir,frames] of strips) {
    if (frames.length < 2) continue;
    execFileSync('magick',[...frames,'-thumbnail','208x132^','-gravity','center','-extent','208x132',
        '+append','-strip','-quality','76',resolve(dir,'strip.webp')]);
}
for (const name of readdirSync(resolve(images,'avatars')).filter(n=>n.endsWith('.jpg'))) {
    encode(resolve(images,'avatars',name), resolve(images,'avatars/thumb',name.replace(/\.jpg$/,'.webp')),384,85);
}
const rows = list.map(entry=>'    '+JSON.stringify(entry));
writeFileSync(resolve(root,'assets/js/photos.js'),
    '// Generated from the published activity galleries by tools/photos.mjs.\nwindow.HRGPhotos = [\n'+rows.join(',\n')+'\n];\n');
console.log(list.length+' event previews, '+new Set(list.map(([p])=>p.split('/')[0])).size+' activities');
