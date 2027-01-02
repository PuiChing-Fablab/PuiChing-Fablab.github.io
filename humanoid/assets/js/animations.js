/* Chromatic titles, hero slideshow, circuit pulses and scroll charging. */
(function () {
    'use strict';

    var preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    var reducedMotion = preference.matches;
    var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    var motionListeners = [];

    function motionEnabled() { return !reducedMotion; }
    function syncMotion() {
        reducedMotion = preference.matches;
        document.documentElement.classList.toggle('effects-paused', !motionEnabled());
        motionListeners.forEach(function (listener) { listener(); });
    }
    preference.addEventListener('change', syncMotion);
    document.addEventListener('visibilitychange', syncMotion);
    window.addEventListener('pageshow', syncMotion);

    function initBrandName() {
        document.querySelectorAll('.brand-name').forEach(function (el) {
            var probe = document.createElement('div');

            function intended() {
                probe.innerHTML = el.__i18nText != null ? el.__i18nText : el.innerHTML;
                return probe.textContent.replace(/\s+/g, ' ').trim();
            }

            // Keep the school and place on one line, including translations
            // where the group comes first.
            function split(text) {
                var school = text.indexOf('Pui Ching Middle School');
                if (school > 0) return [text.slice(0, school).trim(), text.slice(school)];
                var cut = text.indexOf(')');
                if (cut > 0 && cut < text.length - 1) {
                    return [text.slice(0, cut + 1), text.slice(cut + 1).trim()];
                }
                return [text];
            }

            function render() {
                var text = intended();
                el.textContent = '';
                // The location sits outside the width shared by School and Group.
                const english = text.match(/^(Pui Ching Middle School) (\(Macau\)) (Humanoid Robot Group)$/);
                if (english) {
                    const school = document.createElement('span');
                    const place = document.createElement('span');
                    const group = document.createElement('span');
                    school.className = 'brand-line';
                    place.className = 'brand-place';
                    group.className = 'brand-line brand-group';
                    school.textContent = english[1];
                    place.textContent = english[2];
                    group.textContent = english[3];
                    el.append(school, ' ', place, ' ', group);
                    return;
                }
                split(text).forEach(function (text, index) {
                    if (index) el.appendChild(document.createTextNode(' '));
                    var line = document.createElement('span');
                    line.className = 'brand-line';
                    line.textContent = text;
                    el.appendChild(line);
                });
            }

            render();
            // A language switch rewrites the element with plain text, so the
            // lines have to be laid out again.
            document.addEventListener('i18n:applied', render);
        });
    }

    function initTitleTyping() {
        document.querySelectorAll('#page-main h1').forEach(function (title) {
            var original = title.innerHTML;
            var characters = [];
            var timer = 0;
            var visible = false;
            var cursor = null;
            var position = 0;
            var segmenter = typeof Intl.Segmenter === 'function'
                ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;

            function stop() {
                clearTimeout(timer);
                timer = 0;
                title.classList.remove('is-title-running');
                if (cursor) cursor.classList.remove('is-cursor');
                cursor = null;
            }

            function typeNext() {
                if (cursor) cursor.classList.remove('is-cursor');
                cursor = characters[position++];
                cursor.classList.add('is-revealed', 'is-cursor');
                if (position < characters.length) {
                    timer = setTimeout(typeNext, Math.min(110, Math.max(28, 1350 / characters.length)));
                } else {
                    cursor.classList.remove('is-cursor');
                    cursor = null;
                    timer = 0;
                    // Leave the complete heading in place while the visitor reads.
                    title.classList.remove('is-title-running');
                }
            }

            function start() {
                stop();
                if (!visible || !motionEnabled() || document.hidden || !characters.length) return;
                characters.forEach(function (character) { character.classList.remove('is-revealed'); });
                position = 0;
                title.classList.add('is-title-running');
                typeNext();
            }

            function sync() {
                if (visible && motionEnabled() && !document.hidden) {
                    if (!timer && !position) start();
                } else {
                    stop();
                }
            }

            function render() {
                stop();
                position = 0;
                characters = [];
                var visual = document.createElement('span');
                visual.className = 'title-type__visual';
                visual.setAttribute('aria-hidden', 'true');
                visual.innerHTML = title.__i18nText != null ? title.__i18nText : original;
                var label = visual.cloneNode(true);
                label.querySelectorAll('br').forEach(function (br) { br.replaceWith(' '); });
                // Assistive technology receives one complete, stable heading.
                title.setAttribute('aria-label', label.textContent.replace(/\s+/g, ' ').trim());
                var walker = document.createTreeWalker(visual, NodeFilter.SHOW_TEXT);
                var nodes = [];
                while (walker.nextNode()) nodes.push(walker.currentNode);
                nodes.forEach(function (node) {
                    var fragment = document.createDocumentFragment();
                    var letters = segmenter ? Array.from(segmenter.segment(node.textContent), function (part) { return part.segment; }) : Array.from(node.textContent);
                    letters.forEach(function (letter) {
                        if (/^\s+$/.test(letter)) {
                            fragment.appendChild(document.createTextNode(letter));
                            return;
                        }
                        var character = document.createElement('span');
                        character.className = 'title-character';
                        character.textContent = letter;
                        characters.push(character);
                        fragment.appendChild(character);
                    });
                    node.replaceWith(fragment);
                });
                // Keep both lines coloured even when the animation is paused.
                characters.forEach(function (character,i) {
                    var t = i / Math.max(1, characters.length-1);
                    character.style.setProperty('--letter-hue', (178+139*t).toFixed(1));
                    character.style.setProperty('--letter-lightness', (78+6*Math.cos(9*t)).toFixed(1)+'%');
                });
                // The About heading keeps the same team colours in all four languages.
                const name = 'PCMS-HRG';
                if (visual.textContent.trim().endsWith(name)) {
                    const inks = ['#ff8291','#ff6376','#ff5369','#ff4865','#d49fe3','#809cff','#619cff','#74c7ff'];
                    characters.slice(-name.length).forEach(function (character, i) {
                        character.classList.add('brand-letter');
                        character.style.setProperty('--brand-ink', inks[i]);
                    });
                }
                title.replaceChildren(visual);
                title.classList.add('title-type');
                sync();
            }

            render();
            if ('IntersectionObserver' in window) {
                new IntersectionObserver(function (entries) {
                    visible = entries[0].isIntersecting;
                    sync();
                }, { threshold: 0.1 }).observe(title);
            } else {
                visible = true;
                sync();
            }
            motionListeners.push(sync);
            window.addEventListener('pagehide', stop);
            document.addEventListener('i18n:applied', render);
        });
    }

    function initMotion() {
        if (!('IntersectionObserver' in window) || !Element.prototype.animate) return;
        var running = new Set();
        var revealed = new WeakSet();

        function play(el, frames, options) {
            if (!motionEnabled()) return;
            var animation = el.animate(frames, options);
            running.add(animation);
            animation.finished.then(function () { running.delete(animation); }, function () { running.delete(animation); });
        }

        // Content is visible in the document even if motion is unavailable.
        // Nothing depends on a hidden-until-JavaScript class or a page loader.
        var observer = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry, index) {
                if (!entry.isIntersecting) return;
                var el = entry.target;
                observer.unobserve(el);
                if (revealed.has(el) || !motionEnabled()) return;
                revealed.add(el);
                if (el.matches('.section-divider')) {
                    el.classList.add('is-plotted');
                    return;
                }
                if (el.matches('.journey-item')) el.classList.add('in-view');
                play(el, [
                    { opacity: 0.85, transform: 'translateY(12px)' },
                    { opacity: 1, transform: 'translateY(0)' }
                ], { duration: 420, delay: (index % 4) * 38, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' });
            });
        }, { threshold: 0.12, rootMargin: '0px 0px -24px 0px' });

        document.querySelectorAll('.section-divider, .team-console, .programme-link, .member-card, .mentor, .journey-item, .gallery-item, .video-card, .callout').forEach(function (el) {
            if (el.tagName !== 'H1') observer.observe(el);
        });

        motionListeners.push(function () {
            if (motionEnabled()) return;
            running.forEach(function (animation) { animation.cancel(); });
            running.clear();
        });
    }

    // Two programme cursors draw a selection around the photograph. Pointer
    // movement is projected onto its edges, never over the people or the copy.
    function initPhotoGuides() {
        const panel = document.querySelector('.hero-photos, .page-heading__photo');
        if (!panel) return;
        const guides = document.createElement('div');
        guides.className = 'photo-guides is-drawing';
        guides.setAttribute('aria-hidden','true');
        guides.setAttribute('data-i18n-skip','');
        for (const name of ['T1','K1']) {
            const edge = document.createElement('span');
            edge.className = 'photo-guide';
            const cursor = document.createElement('span');
            cursor.className = 'guide-cursor';
            cursor.textContent = name;
            edge.appendChild(cursor);
            guides.appendChild(edge);
        }
        panel.appendChild(guides);
        guides.addEventListener('animationend', function (event) {
            if (event.animationName === 'plot-cursor') guides.classList.remove('is-drawing');
        });

        let frame = 0, clientX = 0;
        function follow() {
            frame = 0;
            const rect = guides.getBoundingClientRect();
            if (!rect.width) return;
            const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
            guides.classList.remove('is-drawing');
            guides.style.setProperty('--guide-x', (6 + 88*x).toFixed(2) + '%');
            guides.classList.add('is-following');
        }
        function reset() {
            cancelAnimationFrame(frame);
            frame = 0;
            guides.classList.remove('is-following');
        }
        panel.addEventListener('pointermove', function (event) {
            if (!motionEnabled() || !finePointer.matches || event.pointerType === 'touch') return;
            clientX = event.clientX;
            if (!frame) frame = requestAnimationFrame(follow);
        }, {passive:true});
        panel.addEventListener('pointerleave', reset);
        panel.addEventListener('pointercancel', reset);
        motionListeners.push(function () {
            if (!motionEnabled() || document.hidden) {
                reset();
                guides.classList.remove('is-drawing');
            }
        });
    }

    function initPointerDepth() {
        const wordmark = document.querySelector('.team-wordmark');
        if (wordmark) {
            const shine = wordmark.querySelector('.mark-glint');
            wordmark.addEventListener('pointermove',e=>{
                if (!motionEnabled() || e.pointerType==='touch') return;
                const box = wordmark.getBoundingClientRect();
                const x = (e.clientX-box.left)/box.width;
                shine.style.transform='translateX('+(x*566+103)+'px) skewX(-25deg)';
            });
            wordmark.addEventListener('pointerleave',()=>shine.style.removeProperty('transform'));
        }
        document.querySelectorAll('.robot-showcase').forEach(function (el) {
            var frame = 0;
            var point;
            function reset() {
                if (!frame && !point) return;
                point = null;
                cancelAnimationFrame(frame);
                frame = 0;
                el.classList.remove('has-pointer-motion');
                el.style.removeProperty('--pointer-x');
                el.style.removeProperty('--pointer-y');
            }
            el.addEventListener('pointermove', function (event) {
                if (!motionEnabled() || !finePointer.matches || event.pointerType === 'touch') return;
                point = { x: event.clientX, y: event.clientY };
                if (frame) return;
                frame = requestAnimationFrame(function () {
                    frame = 0;
                    var box = el.getBoundingClientRect();
                    if (!box.width || !box.height) return;
                    var x = Math.max(-1, Math.min(1, (point.x - box.left) / box.width * 2 - 1));
                    var y = Math.max(-1, Math.min(1, (point.y - box.top) / box.height * 2 - 1));
                    el.style.setProperty('--pointer-x', x.toFixed(3));
                    el.style.setProperty('--pointer-y', y.toFixed(3));
                    el.classList.add('has-pointer-motion');
                });
            }, { passive: true });
            el.addEventListener('pointerleave', reset);
            el.addEventListener('pointercancel', reset);
            window.addEventListener('scroll', reset, { passive: true });
            window.addEventListener('pagehide', reset);
            document.addEventListener('visibilitychange', function () { if (document.hidden) reset(); });
            finePointer.addEventListener('change', reset);
            motionListeners.push(reset);
        });
    }

    function emphasiseSurname(label, name, chinese) {
        const family = document.createElement('b');
        const split = chinese ? 1 : name.indexOf(' ');
        family.textContent = split > 0 ? name.slice(0,split) : name;
        label.replaceChildren(family, split > 0 ? name.slice(split) : '');
    }
    function formatNames() {
        document.querySelectorAll('.team-portrait__name [lang], .member-name, .mentor-name, #members .member-cn, #coaches .member-cn').forEach(label=>{
            emphasiseSurname(label,label.textContent,label.lang==='zh-Hant' || label.classList.contains('member-cn'));
        });
    }

    // A tilted star field around the crest. Reserve space for each portrait so
    // that depth, drift and focus never depend on a frame-by-frame layout search.
    function initPortraits(stage) {
        if (!window.IntersectionObserver || !window.ResizeObserver) return;
        const panel=stage.closest('.team-console');
        const badge=panel.querySelector('.portrait-focus');
        const logo=badge.querySelector('img');
        const caption=badge.querySelector('.portrait-caption');
        const faces=Array.from(panel.querySelectorAll('.team-portrait'));
        // Inner orbit for the coaches, two wider orbits for the team.
        // One turn shared by all tracks keeps adjacent faces separated.
        const coaches=faces.filter(face=>face.hash.startsWith('#coach-')).length;
        if (!coaches || coaches>4 || faces.length-coaches>20) return;
        const middle=Math.round((faces.length-coaches)*.41);
        const tracks=[
            {rx:22,ry:17, count:coaches, phase:-Math.PI/2},
            {rx:33.5,ry:26, count:middle, phase:-.35},
            {rx:45,ry:36, count:faces.length-coaches-middle, phase:.14}
        ];
        const canvas=document.createElement('canvas');
        const ctx=canvas.getContext('2d');
        if (!ctx) return;
        canvas.setAttribute('aria-hidden','true');
        stage.replaceChildren(canvas,...faces,badge);
        panel.classList.add('has-cloud');
        stage.classList.add('portrait-cloud');
        badge.hidden=false;
        badge.draggable=false;
        const team=faces.map((el,i)=>{
            el.draggable=el.querySelector('img').draggable=false;
            const k=i<coaches ? 0 : i<coaches+middle ? 1 : 2;
            const orbit=tracks[k];
            const a=orbit.phase+2*Math.PI*i/orbit.count;
            return {el,orbit,a,z:.5,focus:0,px:50,py:41,phase:i*2.39996};
        });
        let active=-1, near=-1, keyboard=-1, pointer=null;
        let visible=false, frame=0, last=0, time=0, size=0, height=0, next=0;
        let panX=0, panY=0, starsAt=-1;
        let rotation=0;
        const sparks=Array.from({length:12},(_,i)=>({
            angle:i*2.39996, radius:5.2+(i%6)*.73, size:i%4===0?.36:.2
        }));
        function select(index) {
            if (index===active) return;
            if (active>=0) faces[active].classList.remove('is-current');
            active=index;
            const el=faces[index];
            el.classList.add('is-current');
            badge.href=el.getAttribute('href');
            badge.classList.toggle('is-coach',index<coaches);
            caption.replaceChildren(el.querySelector('.team-portrait__name').cloneNode(true));
            next=time+4;
        }
        function stars() {
            ctx.clearRect(0,0,100,height);
            for (const t of tracks) {
                const ink=ctx.createLinearGradient(50-t.rx,0,50+t.rx,0);
                ink.addColorStop(0,'#53b6ff72');
                ink.addColorStop(.52,'#909dff4d');
                ink.addColorStop(1,'#ff729270');
                ctx.strokeStyle=ink;
                ctx.lineWidth=.14;
                ctx.beginPath();
                ctx.ellipse(50,41,t.rx,t.ry,0,0,2*Math.PI);
                ctx.stroke();
            }
            for (const p of team) {
                const r=p.orbit===tracks[0]?5.5:4.25;
                const colour=p.px<50?'#7fcaff':'#ff91af';
                ctx.fillStyle=ctx.strokeStyle=colour;
                for (const star of sparks) {
                    const a=star.angle+p.phase+time*.26;
                    const dist=(star.radius+r-4)*(.86+.27*p.z+p.focus*.26);
                    const x=p.px+dist*Math.cos(a), y=p.py+dist*Math.sin(a)*.86;
                    ctx.globalAlpha=.085+p.focus*.24;
                    ctx.lineWidth=.1;
                    ctx.beginPath();
                    ctx.moveTo(p.px,p.py);
                    ctx.lineTo(x,y);
                    ctx.stroke();
                    ctx.globalAlpha=.24+.38*p.z+p.focus*.34;
                    ctx.beginPath();
                    ctx.arc(x,y,star.size*(.86+p.z*.28+p.focus*.56),0,Math.PI*2);
                    ctx.fill();
                }
            }
            ctx.globalAlpha=1;
            starsAt=time;
        }
        function paint(dt) {
            if (!size) return;
            const motion=motionEnabled();
            const ease=motion ? 1-Math.exp(-dt*10) : 1;
            panX+=((motion && pointer ? pointer.x/50-1 : 0)-panX)*ease;
            panY+=((motion && pointer ? pointer.y/41-1 : 0)-panY)*ease;
            let closest=-1, distance=7;
            if (pointer) team.forEach((p,i)=>{
                const d=Math.hypot(pointer.x-p.px,pointer.y-p.py);
                if (d<distance) { closest=i; distance=d; }
            });
            const target=keyboard>=0 ? keyboard : closest;
            if (target!==near) {
                near=target;
                next=time+4;
                if (near>=0) select(near);
            }
            if (near<0 && !pointer && time>=next) select((active+1)%faces.length);
            if (motion && near<0 && !pointer) rotation+=dt*.057;
            team.forEach((p,i)=>{
                p.focus+=((i===near?1:0)-p.focus)*ease;
                const angle=p.a+rotation;
                const sin=Math.sin(angle);
                p.z=(1+sin)*.5;
                p.px=50+Math.cos(angle)*p.orbit.rx+panX*sin*.65;
                p.py=41+sin*p.orbit.ry+panY*sin*.55;
                const scale=.84+.16*p.z+p.focus*.25;
                p.el.style.transform='translate3d('+(p.px-50).toFixed(2)+'cqw,'+(p.py-height/2).toFixed(2)+'cqw,0) translate(-50%,-50%) scale('+scale.toFixed(3)+')';
                p.el.style.opacity=(i===active?1:.69+.29*p.z-(near>=0?.16:0)).toFixed(2);
            });
            logo.style.transform='perspective(420px) rotateY('+(25*panX+16*Math.sin(time*.72))+'deg) rotateX('+(-panY*18+8*Math.cos(time*.74))+'deg)';
            if (!motion || time-starsAt>=.031) stars();
        }
        function tick(now) {
            // Avoid recomputing the full roster at 120 Hz on high-refresh screens.
            if (last && now-last < (pointer || keyboard>=0 ? 15 : 31)) {
                frame=requestAnimationFrame(tick);
                return;
            }
            const dt=last?Math.min(.05,(now-last)/1000):0;
            last=now;
            time+=dt;
            paint(dt);
            frame=requestAnimationFrame(tick);
        }
        function sync() {
            cancelAnimationFrame(frame);
            last=frame=0;
            if (!visible || document.hidden) return;
            if (motionEnabled()) frame=requestAnimationFrame(tick);
            else paint(0);
        }
        function resize() {
            size=stage.clientWidth;
            if (!size) return;
            height=stage.clientHeight*100/size;
            const ratio=Math.min(1.5,devicePixelRatio||1);
            canvas.width=Math.round(size*ratio);
            canvas.height=Math.round(stage.clientHeight*ratio);
            ctx.setTransform(canvas.width/100,0,0,canvas.height/height,0,0);
            starsAt=-1;
            paint(0);
        }
        function refresh() { if (!motionEnabled()) paint(0); }
        stage.addEventListener('pointermove',e=>{
            if (e.pointerType==='touch' || !size) return;
            const b=stage.getBoundingClientRect();
            pointer={x:(e.clientX-b.left)*100/b.width,y:(e.clientY-b.top)*100/b.width};
            keyboard=-1;
            refresh();
        });
        stage.addEventListener('pointerleave',()=>{pointer=null;refresh();});
        stage.addEventListener('focusout',()=>{keyboard=-1;refresh();});
        faces.forEach((el,i)=>el.addEventListener('focus',()=>{
            keyboard=i;
            select(i);
            refresh();
        }));
        stage.addEventListener('keydown',e=>{
            if (e.ctrlKey || e.altKey || e.metaKey) return;
            const offset={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];
            if (!offset) return;
            e.preventDefault();
            faces[(active+offset+faces.length)%faces.length].focus({preventScroll:true});
        });
        select(0);
        new ResizeObserver(resize).observe(stage);
        new IntersectionObserver(([entry])=>{ visible=entry.isIntersecting; sync(); }).observe(stage);
        motionListeners.push(sync);
        resize();
    }

    function initOrbit() {
        const directory = document.querySelector('.team-portraits');
        if (directory) return initPortraits(directory);
        const stage = document.querySelector('.team-orbit');
        if (!stage || !window.ResizeObserver || !window.IntersectionObserver) return;
        const canvas = stage.querySelector('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const names = stage.querySelector('.orbit-names');
        const badge = stage.querySelector('.orbit-emblem');
        let moved = false;
        var width, height, radius, frame = 0, last = 0, visible = false;
        var crest = {x:0, cy:0, weight:0};
        var yaw = .45, pitch = -.18, vx = 0, vy = 0, drag = null, hover = false;
        var coaches = [], people = [], coachAngle = 0;
        (window.HRGRoster || []).forEach(function (pair) {
            var el = document.createElement('span');
            el.className = 'orbit-name';
            ['en','zh-Hant'].forEach(function (lang,index) {
                var label = document.createElement('span');
                label.lang = lang;
                emphasiseSurname(label,pair[index],lang==='zh-Hant');
                el.appendChild(label);
            });
            names.appendChild(el);
            if (pair[2] === 'coach') {
                el.classList.add('orbit-coach');
                coaches.push({el:el, weight:0});
            } else people.push({el:el});
        });
        people.forEach(function (person, i) {
            person.y = (2*i+1)/people.length - 1;
            person.a = i*2.399963;
            person.r = Math.sqrt(1-person.y*person.y);
        });
        function drawGlobe(cs, sn, cx, cy) {
            ctx.clearRect(0,0,width,height);
            ctx.save();
            ctx.translate(cx,cy);
            ctx.scale(radius,radius);
            // Parallel projection keeps the wireframe circular at every angle.
            ctx.lineWidth = .8/radius;
            var glow = ctx.createLinearGradient(-1,-1,1,1);
            glow.addColorStop(0,'#57ffff');
            glow.addColorStop(.52,'#74afff');
            glow.addColorStop(1,'#dd80ff');
            ctx.strokeStyle = glow;
            ctx.globalAlpha = .56;
            ctx.beginPath();
            ctx.arc(0,0,1,0,Math.PI*2);
            ctx.stroke();
            ctx.globalAlpha = .24;
            ctx.beginPath();
            for (var i=-3;i<=3;i++) {
                var lat = Math.PI*i/8;
                ctx.moveTo(Math.cos(lat),Math.sin(lat)*cs);
                ctx.ellipse(0,Math.sin(lat)*cs,Math.cos(lat),Math.abs(Math.cos(lat)*sn),0,0,Math.PI*2);
            }
            ctx.stroke();
            ctx.globalAlpha = .32;
            ctx.setLineDash([1.4/radius,5/radius]);
            ctx.beginPath();
            for (var j=0;j<8;j++) {
                var a = yaw+Math.PI*j/8;
                var dx = Math.sin(a), dy = Math.cos(a)*sn;
                for (var k=0;k<=52;k++) {
                    var t = Math.PI*k/26;
                    var x = dx*Math.cos(t), y = cs*Math.sin(t)+dy*Math.cos(t);
                    if (k===0) ctx.moveTo(x,y);
                    else ctx.lineTo(x,y);
                }
            }
            ctx.stroke();
            ctx.fillStyle = glow;
            for (var dot=0;dot<125;dot++) {
                var latY=dot/62-1, r=Math.sqrt(1-latY*latY);
                var longitude=dot*2.399963+yaw;
                var depth=r*Math.cos(longitude);
                ctx.globalAlpha=.5+.35*(depth*cs-latY*sn);
                ctx.beginPath();
                ctx.arc(r*Math.sin(longitude),latY*cs+depth*sn,(dot%5===0 ? 1.7 : .9)/radius,0,Math.PI*2);
                ctx.fill();
            }
            ctx.restore();
        }
        function draw(labelsOnly) {
            if (!width || !height) return;
            var cs = Math.cos(pitch), sn = Math.sin(pitch);
            var cx = width/2, cy = height/2;
            if (!labelsOnly) drawGlobe(cs, sn, cx, cy);

            // Round the corners of the inner orbit while keeping each two-line
            // name outside the crest. Students avoid these moving bounds.
            coaches.forEach(function (coach, i) {
                var angle = coachAngle - Math.PI/2 - i*2*Math.PI/coaches.length;
                var dx = Math.cos(angle), dy = Math.sin(angle);
                var span = 1.1 / Math.pow(dx ** 8 + dy ** 8, 1/8);
                coach.x = dx * (crest.hw + coach.hw) * span;
                coach.cy = dy * (crest.hh + coach.hh) * span;
                coach.el.style.transform = 'translate3d('+coach.x.toFixed(2)+'px,'+coach.cy.toFixed(2)+'px,0) translate(-50%,-50%)';
            });
            // Project each label to its surface point, then relax intersecting
            // bounds. Near-side names move less and the emblem stays fixed.
            var labels = [crest].concat(coaches);
            var fixed = labels.length;
            people.forEach(function (person) {
                var a = person.a+yaw, z = person.r*Math.cos(a);
                person.z = z*cs-person.y*sn;
                person.scale = .87+person.z*.18;
                person.weight = 1-person.z*.57;
                person.hw = person.w*person.scale/2 + (width<360 ? 2 : 3);
                person.hh = person.h*person.scale/2 + 2;
                var distance = Math.sqrt(Math.max(.0001,1-person.z*person.z));
                var orbit = radius*(.65+.35*distance)/distance;
                var targetX = orbit*person.r*Math.sin(a);
                var targetY = orbit*(person.y*cs+z*sn);
                // Keep neighbours on the same side of each other during slow rotation.
                var ease = person.x===undefined || drag || !motionEnabled() ? 1 : .32;
                person.x = ease===1 ? targetX : person.x+(targetX-person.x)*ease;
                person.cy = ease===1 ? targetY : person.cy+(targetY-person.cy)*ease;
                labels.push(person);
            });
            for (var pass=0;pass<18;pass++) {
                var touching = false;
                for (var u=fixed;u<labels.length;u++) {
                    var item=labels[u];
                    for (var v=0;v<u;v++) {
                        var other=labels[v];
                        var hx=item.x-other.x, hy=item.cy-other.cy;
                        var px=item.hw+other.hw-Math.abs(hx), py=item.hh+other.hh-Math.abs(hy);
                        if (px<.15 || py<.15) continue;
                        touching = true;
                        var part=item.weight/(item.weight+other.weight);
                        var atSide = Math.abs(item.x)+item.hw>=cx-1;
                        var atPole = Math.abs(item.cy)+item.hh>=cy-1;
                        if ((px<py*1.25 && !atSide) || (atPole && px<item.hw)) {
                            var shiftX=(hx<0 ? -px : px);
                            item.x+=shiftX*part;
                            other.x-=shiftX*(1-part);
                        } else {
                            var shiftY=(hy<0 ? -py : py);
                            item.cy+=shiftY*part;
                            other.cy-=shiftY*(1-part);
                        }
                    }
                }
                people.forEach(function (p) {
                    p.x=Math.max(p.hw-cx,Math.min(cx-p.hw,p.x));
                    p.cy=Math.max(p.hh-cy,Math.min(cy-p.hh,p.cy));
                });
                if (!touching) break;
            }
            // A dense cluster can get pinned between the badge and the rim.
            // Move the last label to the closest open space in that case.
            function fits(p, x, y, index) {
                if (Math.abs(x)+p.hw>cx || Math.abs(y)+p.hh>cy || x*x+y*y<radius*radius*.25) return false;
                for (var j=0;j<fixed+index;j++) {
                    var b=labels[j];
                    if (Math.abs(x-b.x)<p.hw+b.hw-1 && Math.abs(y-b.cy)<p.hh+b.hh-1) return false;
                }
                return true;
            }
            people.forEach(function (p,index) {
                if (!fits(p,p.x,p.cy,index)) {
                    // Probe the free edges of the occupied rectangles. Narrow gaps
                    // near the rim can fall between samples of a radial search.
                    var xs = [p.x,p.hw-cx,cx-p.hw], ys = [p.cy,p.hh-cy,cy-p.hh];
                    for (var j=0;j<fixed+index;j++) {
                        var b=labels[j];
                        xs.push(b.x-b.hw-p.hw,b.x+b.hw+p.hw);
                        ys.push(b.cy-b.hh-p.hh,b.cy+b.hh+p.hh);
                    }
                    var best = Infinity, bx = p.x, by = p.cy;
                    for (var x of xs) {
                        for (var y of ys) {
                            var d=(x-p.x)**2+(y-p.cy)**2;
                            if (d<best && fits(p,x,y,index)) { best=d; bx=x; by=y; }
                        }
                    }
                    p.x=bx; p.cy=by;
                }
                p.el.style.opacity = (.78 + .22*p.z).toFixed(2);
                p.el.style.transform = 'translate3d('+p.x.toFixed(1)+'px,'+p.cy.toFixed(1)+'px,0) translate(-50%,-50%) scale('+p.scale.toFixed(3)+')';
            });
            badge.style.transform = 'perspective(740px) rotateX('+ (-pitch*12) +'deg) rotateY('+
                (11*Math.sin(yaw*2)) +'deg)';
        }
        function tick(now) {
            frame=0;
            if (!visible || document.hidden || !motionEnabled()) return;
            if (last && now-last<31) { frame=requestAnimationFrame(tick); return; }
            var dt = last ? Math.min(.05,(now-last)/1000) : 0;
            last = now;
            coachAngle = (coachAngle + dt * Math.PI/13) % (2*Math.PI);
            var held = drag || (hover && Math.abs(vx)+Math.abs(vy)<.02);
            if (!held) {
                var decay = Math.exp(-dt*3.4);
                vx *= decay;
                vy *= decay;
                yaw += (vx+(hover ? 0 : .18))*dt;
                pitch = Math.max(-1.5,Math.min(1.5,pitch+vy*dt));
            }
            draw(held);
            frame=requestAnimationFrame(tick);
        }
        function sync() {
            cancelAnimationFrame(frame);
            last=frame=0;
            if (visible && !document.hidden && motionEnabled()) frame=requestAnimationFrame(tick);
            else vx=vy=0;
        }
        function resize() {
            var dpr = Math.min(devicePixelRatio || 1,1.5);
            width = stage.clientWidth; height = stage.clientHeight;
            radius = Math.min(width*.404,height*.438);
            canvas.width = Math.round(width*dpr); canvas.height = Math.round(height*dpr);
            ctx.setTransform(dpr,0,0,dpr,0,0);
            // Keep the coaches next to the crest even when the sphere is dragged.
            crest.hw = badge.offsetWidth/2 + 5;
            crest.hh = badge.offsetHeight/2 + 5;
            coaches.forEach(function (coach) {
                coach.hw = coach.el.offsetWidth/2 + 5;
                coach.hh = coach.el.offsetHeight/2 + 4;
            });
            people.forEach(function (person) {
                person.x=undefined;
                person.w = person.el.offsetWidth;
                person.h = person.el.offsetHeight;
            });
            draw();
        }
        function rotate(dx,dy) {
            yaw += dx;
            pitch = Math.max(-1.5,Math.min(1.5,pitch+dy));
            draw();
        }
        stage.addEventListener('pointerenter',function (e) {
            if (e.pointerType==='mouse') { hover=true; sync(); }
        });
        stage.addEventListener('pointerleave',function () { hover=false; sync(); });
        stage.addEventListener('pointerdown',function (e) {
            if (!e.isPrimary || e.button!==0 || !radius) return;
            moved=false;
            drag=e;
            vx=vy=0;
            sync();
        });
        stage.addEventListener('pointermove',function (e) {
            if (!drag || drag.pointerId!==e.pointerId) return;
            const dx=(e.clientX-drag.clientX)/radius, dy=(e.clientY-drag.clientY)/radius;
            if (!moved && Math.hypot(dx,dy)*radius<6) return;
            if (!moved) stage.setPointerCapture(e.pointerId);
            moved=true;
            const dt=Math.max(12,e.timeStamp-drag.timeStamp)/1000;
            vx=Math.max(-4,Math.min(4,dx/dt));
            vy=Math.max(-3,Math.min(3,dy/dt));
            rotate(dx,dy);
            drag=e;
        });
        function release(e) {
            if (!drag || drag.pointerId!==e.pointerId) return;
            if (e.timeStamp-drag.timeStamp>90 || e.type==='pointercancel') vx=vy=0;
            drag=null;
            sync();
        }
        stage.addEventListener('pointerup',release);
        stage.addEventListener('pointercancel',release);
        stage.addEventListener('pointerleave',e=>{if(!moved)release(e);});
        stage.addEventListener('lostpointercapture',release);
        stage.addEventListener('click',e=>{if(moved && e.detail)e.preventDefault();},true);
        stage.addEventListener('keydown',function (e) {
            var steps={ArrowLeft:[-.34,0],ArrowRight:[.34,0],ArrowUp:[0,-.24],ArrowDown:[0,.24]};
            if (!Object.hasOwn(steps,e.key) || e.ctrlKey || e.altKey || e.metaKey) return;
            e.preventDefault();
            vx=vy=0;
            rotate(steps[e.key][0],steps[e.key][1]);
        });
        var dimensions = new ResizeObserver(resize);
        dimensions.observe(stage);
        // Re-measure if a late webfont changes an individual name.
        names.querySelectorAll('.orbit-name').forEach(function (el) { dimensions.observe(el); });
        new IntersectionObserver(function (entries) { visible=entries[0].isIntersecting; sync(); }).observe(stage);
        document.fonts.ready.then(resize);
        document.addEventListener('i18n:applied',resize);
        motionListeners.push(sync);
        resize();
    }

    // Horizontal strands carry both the faint field and the brighter team name.
    function initSignature() {
        var bar = document.querySelector('.site-footer .footer-bar');
        if (!bar) return;
        var canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
        if (!ctx) return;
        canvas.className = 'signature';
        canvas.setAttribute('aria-hidden','true');
        bar.after(canvas);

        var visible = false, frame = 0, last = 0, time = 0;
        var width, height, barWidth, pitch, rows, scale, pointer, previousPoint, movement = false;
        var spacing, columns, shifts, speeds;
        const palette = getComputedStyle(document.documentElement);
        const inkColour = name=>palette.getPropertyValue('--hrg-'+name).trim();
        const spectrum = [
            [0,inkColour('red')], [.16,inkColour('rose')], [.32,inkColour('cherry')],
            [.46,inkColour('blue')], [.63,inkColour('ice')], [.82,inkColour('azure')]
        ];
        function sizeChanged() {
            return width !== canvas.clientWidth || height !== canvas.clientHeight || barWidth !== bar.clientWidth;
        }
        function resize() {
            if (!visible || document.hidden) return;
            var sameSize = !sizeChanged();
            width = canvas.clientWidth; height = canvas.clientHeight;
            barWidth = bar.clientWidth;
            if (!width || !height || !barWidth) return;
            var ratio = Math.min(devicePixelRatio || 1, 1.6, Math.sqrt(950000 / (width * height)));
            var w = Math.round(width * ratio), h = Math.round(height * ratio);
            var cached = rows && scale === ratio && sameSize;
            canvas.width = w;
            canvas.height = h;
            if (!cached) sample(w, h, ratio);
            ctx.setTransform(ratio,0,0,ratio,0,0);
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            draw();
        }
        // The crest fits these 566 × 96 outlines into a 1500 × 254 wordmark.
        // Keep a local path for offline rendering and a same-origin canvas.
        const aspect = 1500 / 254;
        const wordmark = new Path2D([
            'M0 96V0H53L65 12V49L53 61H20V96Z M20 18V43H42L45 40V21L42 18Z',
            'M88 0H124L137 13V32H117V21L114 18H98L95 21V75L98 78H114L117 75V64H137V83L124 96H88L75 83V13Z',
            'M147 96V0H168L190 46L212 0H233V96H213V43L196 78H184L167 43V96Z',
            'M256 0H292L305 13V29H285V20L282 17H266L263 20V36L266 39H292L305 52V83L292 96H256L243 83V67H263V76L266 79H282L285 76V60L282 57H256L243 44V13Z',
            'M315 39H344V57H315Z',
            'M354 0H374V38H397V0H417V96H397V57H374V96H354Z',
            'M427 96V0H479L491 12V47L479 59H476L493 96H471L456 60H447V96Z M447 18V42H468L471 39V21L468 18Z',
            'M516 0H553L566 13V30H546V21L543 18H526L523 21V75L526 78H543L546 75V57H532V40H566V83L553 96H516L503 83V13Z'
        ].join(' '));
        // Keep only short numeric ranges when the canvas is released off screen.
        function sample(w, h, ratio) {
            scale = ratio;
            // Keep the first and last strands just inside the letter edges.
            const span = barWidth * ratio;
            const faceHeight = span / aspect;
            const intervals = Math.min(32, Math.max(1, Math.floor(faceHeight / 2)));
            const step = faceHeight / (intervals + .55);
            const top = (h - faceHeight) / 2;
            ctx.save();
            ctx.setTransform(span / 566, 0, 0, faceHeight / 96, (w - span) / 2, top);
            ctx.fill(wordmark, 'evenodd');
            ctx.restore();
            var pixels = ctx.getImageData(0,0,w,h).data;
            pitch = step / ratio;
            rows = [];
            const first = top + step * .55 / 2;
            for (var y = first % step; y < h; y += step) {
                var py = Math.floor(y);
                var ranges = [], start = -1;
                for (var px = 0; px <= w; px++) {
                    var bright = px < w && pixels[(py*w+px)*4+3] > 105;
                    if (bright && start < 0) start = px;
                    if (!bright && start >= 0) { ranges.push(start/ratio, px/ratio); start = -1; }
                }
                rows.push({y:y/ratio, ranges:ranges});
            }
            // Neighbouring points share tension; glyph and field sample the same string.
            columns = Math.min(184, Math.ceil(width/6)) + 1;
            spacing = width/(columns-1);
            shifts = new Float32Array(rows.length*columns);
            speeds = new Float32Array(shifts.length);
            movement = false;
            previousPoint = null;
        }
        function move(dt) {
            var reach = Math.min(width*.23,198), radius = Math.min(height*.39,116);
            var from = previousPoint || pointer;
            var vx = pointer ? pointer.x-from.x : 0, vy = pointer ? pointer.y-from.y : 0;
            var travel = vx*vx+vy*vy;
            var force = Math.min(1.5,1+Math.sqrt(travel)/160);
            var max = 0;
            for (var row=0;row<rows.length;row++) {
                var y = rows[row].y;
                for (var col=1;col<columns-1;col++) {
                    var i = row*columns+col;
                    var offset = shifts[i], speed = speeds[i], target = 0;
                    if (pointer) {
                        // Sweep the whole pointer segment, including fast passes between frames.
                        var x = col*spacing;
                        var t = travel ? Math.min(1,Math.max(0,((x-from.x)*vx+(y-from.y)*vy)/travel)) : 1;
                        var dx = (x-from.x-t*vx)/reach, dy = (y-from.y-t*vy)/radius;
                        if (Math.abs(dx)<1 && Math.abs(dy)<1) {
                            var sign = dy < 0 ? -1 : 1;
                            target = sign*force*radius*.54*(1-Math.abs(dy))**1.08*(1-dx*dx)**3;
                        }
                    }
                    var tension = shifts[i-1]+shifts[i+1]-2*offset;
                    speed += ((target-offset)*(target ? .23 : .083)+tension*.38)*dt;
                    speeds[i] = speed*Math.pow(target ? .62 : .79,dt);
                    max = Math.max(max,Math.abs(offset),Math.abs(speed));
                }
            }
            for (var j=0;j<shifts.length;j++) shifts[j]+=speeds[j]*dt;
            movement = max>.04;
            if (!movement) { shifts.fill(0); speeds.fill(0); }
        }
        function draw() {
            if (!rows) return;
            ctx.clearRect(0,0,width,height);
            var tilt = .46 + .36*Math.sin(time*.66);
            var length = (width+height*tilt)/(1+tilt*tilt);
            var phase = (time/13+.017*Math.sin(time*1.31))%1;
            var start = (phase-1)*(width+height*tilt);
            var ink = ctx.createLinearGradient(start,0,start+2*length,2*length*tilt);
            spectrum.forEach(function (stop) {
                ink.addColorStop(stop[0]/2,stop[1]);
                ink.addColorStop(.5+stop[0]/2,stop[1]);
            });
            ink.addColorStop(1,spectrum[0][1]);
            function trace(index, a, b) {
                var row = rows[index], base = index*columns;
                if (!movement) { ctx.moveTo(a,row.y); ctx.lineTo(b,row.y); return; }
                function value(x) {
                    var c = x/spacing, j = Math.min(columns-2, Math.floor(c));
                    return row.y+shifts[base+j]*(1-c+j)+shifts[base+j+1]*(c-j);
                }
                ctx.moveTo(a,value(a));
                // A midpoint spline removes corners even on low resolution screens.
                for (var k=Math.floor(a/spacing)+1;k*spacing<b;k++) {
                    var next = Math.min(b,(k+1)*spacing);
                    var yy = row.y+shifts[base+k];
                    ctx.quadraticCurveTo(k*spacing,yy,(k*spacing+next)/2,(yy+value(next))/2);
                }
                ctx.lineTo(b,value(b));
            }
            ctx.strokeStyle = ink;
            ctx.globalAlpha = .135;
            ctx.lineWidth = Math.min(1.1,pitch*.29);
            ctx.beginPath();
            rows.forEach(function (_,i) { trace(i,0,width); });
            ctx.stroke();
            ctx.globalAlpha = 1;
            ctx.lineCap = 'butt';
            ctx.lineWidth = pitch*.55;
            ctx.beginPath();
            rows.forEach(function (row,index) {
                for (var i=0;i<row.ranges.length;i+=2) trace(index,row.ranges[i],row.ranges[i+1]);
            });
            ctx.stroke();
            ctx.lineCap = 'round';
            if (movement) {
                ctx.globalCompositeOperation = 'source-atop';
                var streak = ctx.createLinearGradient(width*.35,0,width*.65,height);
                var shine = .5+.39*Math.sin(time*1.8);
                streak.addColorStop(shine-.10,'transparent');
                streak.addColorStop(shine,'#dfedff56');
                streak.addColorStop(shine+.10,'transparent');
                ctx.fillStyle = streak;
                ctx.fillRect(0,0,width,height);
                ctx.globalCompositeOperation = 'source-over';
            }
        }
        function tick(now) {
            frame = requestAnimationFrame(tick);
            var dt = last ? Math.min(64,now-last) : 40;
            if (dt < (pointer || movement ? 15 : 40)) return;
            last = now;
            time += dt/1000;
            if (pointer || movement) {
                for (var left=dt;left>0;left-=12) move(Math.min(left,12)/16);
                previousPoint = pointer;
            }
            draw();
        }
        function sync() {
            cancelAnimationFrame(frame); frame=last=0;
            if (!visible || document.hidden || !motionEnabled()) {
                pointer=previousPoint=null; movement=false;
                if (shifts) { shifts.fill(0); speeds.fill(0); }
                if (!visible || document.hidden) {
                    if (canvas.width>1) canvas.width=canvas.height=1;
                    return;
                }
                time=0;
            }
            if (!rows || canvas.width===1 || sizeChanged()) resize();
            else draw();
            if (motionEnabled()) frame=requestAnimationFrame(tick);
        }
        function point(e) {
            if (!motionEnabled() || !e.isPrimary) return;
            pointer={x:e.offsetX,y:e.offsetY};
        }
        function leave() { pointer=previousPoint=null; }
        canvas.addEventListener('pointerdown',point);
        canvas.addEventListener('pointermove',point);
        canvas.addEventListener('pointerleave',leave);
        canvas.addEventListener('pointercancel',leave);
        canvas.addEventListener('pointerup',function (e) {if(e.pointerType!=='mouse') leave();});
        var observer = new ResizeObserver(function () {
            if (sizeChanged()) resize();
        });
        observer.observe(canvas);
        observer.observe(bar);
        new IntersectionObserver(function (entries) {
            // A resize can queue an exit and a re-entry in the same update.
            visible=entries[entries.length-1].isIntersecting;
            sync();
        }).observe(canvas);
        motionListeners.push(sync);
    }


    function initVisibleEffects() {
        function visibility() { document.documentElement.classList.toggle('motion-suspended', document.hidden); }
        document.addEventListener('visibilitychange', visibility);
        visibility();
        var elements = document.querySelectorAll('.activity-loop, .activity-slide');
        if (!('IntersectionObserver' in window)) return;
        var observer = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) { entry.target.classList.toggle('is-sweep-visible', entry.isIntersecting); });
        }, { threshold: 0.05 });
        elements.forEach(function (element) { observer.observe(element); });
    }

    function initHeroCarousel() {
        var media = document.querySelector('[data-hero-carousel]');
        if (!media) return;
        var slides = Array.from(media.querySelectorAll('.hero-slide'));
        var hero = media.closest('.hero');
        var nav = hero.querySelector('.hero-slideshow-nav');
        nav.hidden = false;
        var counter = nav.querySelector('.hero-slide-count');
        var current = 0, timer = 0, visible = true, suspended = false;
        var caption = media.querySelector('.hero-caption');
        function describe() {
            // Keep the photo alt intact. Only group terms in the visible caption.
            const alt = slides[current].querySelector('img').alt;
            const terms = alt.split(/(PCMS-HRG|RCAP-MOI|人形機器人|機器人|學生|開箱|隊伍合照)/);
            const line = document.createElement('span');
            line.append(...terms.map(function (term, index) {
                if (index % 2 === 0) return term;
                const span = document.createElement('span');
                span.className = 'keep-phrase';
                span.textContent = term;
                return span;
            }));
            caption.replaceChildren(line);
        }
        document.addEventListener('i18n:applied', describe);
        describe();
        function preload(index) {
            var img = slides[index].querySelector('img');
            if (!img.hasAttribute('src')) img.src = img.dataset.src;
            return img;
        }
        // Release old banner references after each crossfade. Keep only the
        // current and upcoming photos, including when skipping several slides.
        function releaseOldSlides() {
            slides.forEach(function (slide, index) {
                if (index === current || index === requested || index === (current + 1) % slides.length) return;
                var img = slide.querySelector('img[src]');
                if (!img || slide.getAnimations().length) return;
                if (!img.dataset.src) img.dataset.src = img.getAttribute('src');
                img.removeAttribute('src');
            });
        }
        media.addEventListener('transitionend', function (event) {
            if (event.target.classList.contains('hero-slide')) releaseOldSlides();
        });
        function eligible() {
            // Keyboard users can stay on a control. A tap or mouse click restarts the countdown.
            return visible && !suspended && !document.hidden && motionEnabled() && !nav.querySelector(':focus-visible');
        }
        var interval = 5000;
        function schedule() {
            clearTimeout(timer);
            timer = 0;
            media.classList.remove('is-counting');
            if (eligible()) {
                media.style.setProperty('--slide-time', interval + 'ms');
                void media.offsetWidth;
                media.classList.add('is-counting');
                timer = setTimeout(function () { show(requested + 1); }, interval);
            }
        }
        var requested = 0;
        async function show(index) {
            clearTimeout(timer);
            var next = requested = (index + slides.length) % slides.length;
            var img = preload(next);
            try { await img.decode(); } catch {
                if (!img.naturalWidth) {
                    if (next === requested) schedule();
                    return;
                }
            }
            if (next !== requested) return;
            current = next;
            slides.forEach(function (slide, i) {
                slide.classList.toggle('is-active', i === current);
                slide.setAttribute('aria-hidden', String(i !== current));
            });
            counter.textContent = String(current + 1).padStart(2, '0') + ' / ' + String(slides.length).padStart(2, '0');
            describe();
            preload((current + 1) % slides.length);
            schedule();
            releaseOldSlides();
        }
        nav.querySelector('.hero-slide-prev').addEventListener('click', function () { show(requested - 1); });
        nav.querySelector('.hero-slide-next').addEventListener('click', function () { show(requested + 1); });
        nav.addEventListener('focusin', schedule);
        nav.addEventListener('focusout', function () { setTimeout(schedule, 0); });
        document.addEventListener('visibilitychange', schedule);
        window.addEventListener('pagehide', function () { suspended = true; schedule(); });
        window.addEventListener('pageshow', function () { suspended = false; schedule(); });
        if ('IntersectionObserver' in window) new IntersectionObserver(function (entries) {
            visible = entries[0].isIntersecting;
            schedule();
        }).observe(hero);
        motionListeners.push(schedule);
        if (motionEnabled()) preload(1);
        schedule();
    }

    function initLightning(rail) {
        var canvas = document.createElement('canvas');
        canvas.className = 'science-lightning';
        canvas.setAttribute('aria-hidden', 'true');
        var ctx = canvas.getContext('2d');
        if (!ctx) return;
        document.body.prepend(canvas);
        var width = 0, height = 0, frame = 0, previous = 0, timer = 0, suspended = false;
        var burst = null, burstNumber = 0;
        function route(points) { return {points,branches:[]}; }
        function buildCircuit(outgoing) {
            const w = width, h = height, bevel = Math.min(36, w * .04, h * .055);
            const handle = rail.centre();
            // Keep the terminal below the sticky menu, even for short handles at the top.
            const header = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--anchor-top'));
            const clear = Math.min(h * .63, (header || 134) + 24);
            const port = handle !== null && handle < h * .4 ? h * .48 : h * .21;
            const contactY = Math.max(clear, outgoing ? (handle ?? h * .43) : port);
            const turn = Math.sign(contactY - h * .30) * Math.min(bevel, Math.abs(contactY - h * .30));
            const path = !outgoing ?
                route([[-24, h * .84], [w * .08, h * .84], [w * .08 + bevel, h * .84 - bevel],
                    [w * .08 + bevel, h * .55 + bevel], [w * .08 + bevel * 2, h * .55],
                    [w * .30, h * .55], [w * .30 + bevel, h * .55 - bevel],
                    [w * .30 + bevel, h * .30 + bevel], [w * .30 + bevel * 2, h * .30],
                    [w * .84, h * .30], [w * .84 + bevel, h * .30 + turn],
                    [w * .84 + bevel, contactY], [w, contactY]]) :
                route([[w, contactY], [w * .96, contactY], [w * .84, h * .43],
                    [w * .78, h * .43], [w * .78 - bevel, h * .43 + bevel],
                    [w * .78 - bevel, h * .72 - bevel], [w * .78 - bevel * 2, h * .72],
                    [w * .45, h * .72], [w * .45 - bevel, h * .72 + bevel],
                    [w * .45 - bevel, h * .86 - bevel], [w * .45 - bevel * 2, h * .86],
                    [w * .17, h * .86], [w * .17 - bevel, h * .86 - bevel],
                    [w * .17 - bevel, h * .65 + bevel], [w * .17 - bevel * 2, h * .65], [-24, h * .65]]);
            const joints = outgoing ? [6, 10] : [4, 8];
            joints.forEach(function (joint, branchIndex) {
                const p = path.points[joint], direction = outgoing ? -1 : 1;
                const reach = Math.min(100, w * .13) * (branchIndex ? -1 : 1);
                const spur = route([p, [p[0], p[1] - direction * bevel],
                    [p[0] + direction * bevel, p[1] - direction * bevel * 2],
                    [p[0] + direction * bevel + reach, p[1] - direction * bevel * 2]]);
                path.branches.push(spur);
            });
            return { ...path, contactY };
        }
        // Generate a fixed discharge tree once. The return stroke illuminates
        // the same ionised channel, instead of dragging a comb of moving forks.
        const leaderMs=60;
        function makeBurst(outgoing) {
            const circuit=buildCircuit(outgoing);
            const forks=[];
            function channel(points) {
                const bolts=[points[0]];
                function split(a,b,amount) {
                    const dx=b[0]-a[0], dy=b[1]-a[1], length=Math.hypot(dx,dy);
                    if (length<8) { bolts.push(b); return; }
                    const t=.35+Math.random()*.3;
                    const offset=(Math.random()-.5)*2*Math.min(amount,length*.28);
                    const m=[a[0]+dx*t-dy*offset/length,a[1]+dy*t+dx*offset/length];
                    split(a,m,amount*.59);
                    split(m,b,amount*.59);
                }
                for (let i=1;i<points.length;i++) {
                    const a=points[i-1], b=points[i];
                    split(a,b,Math.min(70,.24*Math.hypot(a[0]-b[0],a[1]-b[1])));
                }
                return bolts;
            }
            function fork(start,angle,length,depth,onset) {
                const end=[start[0]+length*Math.cos(angle),start[1]+length*Math.sin(angle)];
                const points=channel([start,end]);
                forks.push({points,onset,depth});
                if (depth>1 && length>42) {
                    const joint=points[Math.floor(points.length*(.46+.27*Math.random()))];
                    fork(joint,angle+(Math.random()>.5?1:-1)*(.34+Math.random()*.5),
                        length*(.36+.26*Math.random()),depth-1,onset+12);
                }
            }
            const trunk=channel(circuit.points);
            for (const spur of circuit.branches) {
                const i=trunk.indexOf(spur.points[0]);
                forks.push({points:channel(spur.points),onset:leaderMs*i/trunk.length,depth:2});
            }
            for (let k=0;k<4;k++) {
                const i=Math.floor((.09+Math.random()*.8)*(trunk.length-1));
                const a=trunk[i], b=trunk[i+1];
                const heading=Math.atan2(b[1]-a[1],b[0]-a[0]);
                const angle=heading+(Math.random()<.5?-1:1)*(.38+.71*Math.random());
                fork(a,angle,Math.min(270,width*.32)*(.46+.54*Math.random()),3,leaderMs*i/trunk.length);
            }
            const light=ctx.createLinearGradient(0,0,width,height*.3);
            light.addColorStop(0,'#75fff8');
            light.addColorStop(.34,'#428fff');
            light.addColorStop(.71,'#c582ff');
            light.addColorStop(1,'#76eaff');
            return {trunk,forks,light,outgoing,contactY:circuit.contactY,
                started:0,duration:390+Math.random()*80};
        }
        function render(now) {
            ctx.globalCompositeOperation='source-over';
            ctx.globalAlpha=1;
            ctx.clearRect(0,0,width,height);
            if (!burst || !burst.started) return;
            const age=now-burst.started;
            if (age>=leaderMs && !burst.connected) {
                burst.connected=true;
                rail.strike(burst.contactY,now,false);
            }
            // A brief leader, a sharp strike and a weaker echo. Only the lines brighten.
            const hit=Math.max(0,age-leaderMs);
            const power=age<leaderMs ? .26 : Math.exp(-hit/76)+.43*Math.exp(-(((hit-119)/30)**2));
            ctx.globalCompositeOperation='lighter';
            ctx.lineJoin=ctx.lineCap='round';
            function stroke(points,fraction,gain,size) {
                if (fraction<=0 || gain<.008) return;
                const n=Math.min(points.length,Math.ceil(points.length*fraction));
                ctx.beginPath();
                for(let i=0;i<n;i++) ctx.lineTo(points[i][0],points[i][1]);
                ctx.strokeStyle=burst.light;
                for (const [width,alpha] of [[18,.09],[7,.22],[3,.64]]) {
                    ctx.lineWidth=width*size;
                    ctx.globalAlpha=gain*alpha;
                    ctx.stroke();
                }
                ctx.strokeStyle='#f4ffff';
                ctx.lineWidth=1.48*size;
                ctx.globalAlpha=Math.min(1,gain);
                ctx.stroke();
            }
            for (const branch of burst.forks) {
                stroke(branch.points,(age-branch.onset)/39,power*.78*Math.exp(-hit/151),branch.depth*.18);
            }
            stroke(burst.trunk,age/leaderMs,power,age<leaderMs ? .48 : 1);
            if (burst.connected) {
                const y=burst.contactY;
                const spark=ctx.createRadialGradient(width,y,0,width,y,42);
                spark.addColorStop(0,'#f3ffff');
                spark.addColorStop(.16,'#41f4ffac');
                spark.addColorStop(.5,'#7662ff45');
                spark.addColorStop(1,'transparent');
                ctx.fillStyle=spark;
                ctx.globalAlpha=Math.min(1,power);
                ctx.fillRect(width-42,y-42,42,84);
            }
            ctx.globalAlpha=1;
        }
        function canRun() { return motionEnabled() && !document.hidden && !suspended; }
        function schedule(delay) {
            if (!canRun() || timer || frame) return;
            timer = setTimeout(function () {
                timer = 0;
                if (!canRun()) return;
                burst = makeBurst(burstNumber++ % 2 === 1);
                frame = requestAnimationFrame(tick);
            }, delay);
        }
        function tick(now) {
            frame = 0;
            if (!canRun()) return;
            if (!burst.started) {
                burst.connected=burst.outgoing;
                burst.started=now+(burst.outgoing ? rail.strike(burst.contactY,now,true) : 0);
            }
            if (now < burst.started) { frame=requestAnimationFrame(tick); return; }
            if (now - burst.started >= burst.duration) {
                burst = null; previous = 0; render(now);
                schedule(6800 + Math.random() * 4800);
                return;
            }
            if (!previous || now-previous >= (now-burst.started<150 ? 16 : 33)) { previous=now; render(now); }
            frame = requestAnimationFrame(tick);
        }
        function sync() {
            canvas.hidden = !motionEnabled();
            if (canRun()) { resize(); schedule(1600); }
            else {
                cancelAnimationFrame(frame); clearTimeout(timer);
                frame = 0; timer = 0; previous = 0; burst = null;
                width = height = 0;
                canvas.width = canvas.height = 1;
            }
        }
        function resize() {
            if (!canRun()) return;
            if (width === document.documentElement.clientWidth &&
                (height === innerHeight || (!finePointer.matches && Math.abs(innerHeight-height) < 100))) return;
            width = document.documentElement.clientWidth; height = innerHeight;
            var ratio = Math.min(devicePixelRatio || 1, 1.15, Math.sqrt(1350000 / (width * height || 1)));
            canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
            ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
            if (burst) burst=makeBurst(burst.outgoing);
            render(performance.now());
        }
        window.addEventListener('resize', resize);
        window.addEventListener('pagehide', function () { suspended = true; sync(); });
        window.addEventListener('pageshow', function () { suspended = false; sync(); });
        motionListeners.push(sync); sync();
    }

    function initScrollCharge() {
        const root = document.documentElement;
        const styled = CSS.supports('selector(::-webkit-scrollbar)');
        const contrast = matchMedia('(forced-colors: active)');
        let frame = 0, previous = 0, phase = 0, energy = 0, direction = 1;
        let lastY = scrollY, lastInput = performance.now(), until = 0, suspended = false, pulse = null;
        function canRun() {
            return styled && motionEnabled() && finePointer.matches && !contrast.matches && !document.hidden && !suspended;
        }
        // Read geometry at contact (and when the user moves the target), not on every frame.
        function centre() {
            if (!canRun()) return null;
            const height = root.clientHeight, range = root.scrollHeight - height;
            if (range <= 0 || !height) return null;
            const size = Math.min(height, Math.max(58, height * height / root.scrollHeight));
            return size / 2 + Math.min(1, Math.max(0, scrollY / range)) * (height - size);
        }
        function strike(y, now, outgoing) {
            const target = centre();
            if (target === null) return 0;
            const distance = Math.abs(target - y);
            pulse = { y, target, outgoing, start: now, flight: distance < 8 ? 0 : Math.min(310, 85 + distance * .28) };
            previous = 0;
            if (!frame) frame = requestAnimationFrame(tick);
            return pulse.flight;
        }
        function rest() {
            cancelAnimationFrame(frame);
            frame = previous = until = phase = energy = 0;
            pulse = null;
            for (const name of ['--scroll-charge-energy','--scroll-wave','--scroll-arc','--strike-y','--contact-y','--contact-glow']) {
                root.style.removeProperty(name);
            }
        }
        function tick(now) {
            frame = 0;
            if (!canRun() || (!pulse && now >= until)) { rest(); return; }
            if (!previous || now - previous >= (pulse ? 16 : 40)) {
                const fade = Math.max(0, Math.min(1, (until - now) / 850));
                let power = energy * fade * fade * (3 - 2 * fade);
                const delta = previous ? Math.min(now - previous, 80) : 0;
                phase = (phase + delta * (.00095 + power * .00085)) % 1;
                let wave = (direction > 0 ? phase : 1 - phase) * 130 - 15;
                // Brief fork, bright return, then the steady channel, like the crest.
                let arc = power < .18 ? 0 : phase < .18 ? 50 : phase < .30 ? 100 : phase < .48 ? 50 : 0;
                if (pulse) {
                    const age = now - pulse.start, hit = pulse.outgoing ? age : age - pulse.flight;
                    // Hold a short afterglow at the junction while the tip travels.
                    const contact = age - (pulse.outgoing ? pulse.flight : 0);
                    if (contact >= 0 && contact < 280) {
                        root.style.setProperty('--contact-y',pulse.y.toFixed(1)+'px');
                        root.style.setProperty('--contact-glow',Math.min(1,(280-contact)/180).toFixed(2));
                    } else {
                        root.style.removeProperty('--contact-y');
                        root.style.removeProperty('--contact-glow');
                    }
                    if (age < pulse.flight) {
                        const t = pulse.outgoing ? 1 - age / pulse.flight : age / pulse.flight;
                        const tip = pulse.y + (pulse.target - pulse.y) * t;
                        root.style.setProperty('--strike-y',tip.toFixed(1)+'px');
                    } else {
                        root.style.removeProperty('--strike-y');
                    }
                    if (hit >= 0) {
                        // Mirror the main bolt's bright return and one smaller echo.
                        const glow = Math.exp(-hit/117) + .43*Math.exp(-(((hit-119)/30)**2));
                        power = Math.min(1,Math.max(power,glow));
                        const travel = pulse.outgoing ? pulse.y - pulse.target : pulse.target - pulse.y;
                        wave = 50 + Math.sign(travel) * hit * .27;
                        arc = glow > .6 ? 100 : glow > .13 ? 50 : 0;
                        if (hit >= 470) pulse = null;
                    }
                }
                root.style.setProperty('--scroll-arc', arc+'%');
                root.style.setProperty('--scroll-wave', wave.toFixed(1)+'%');
                root.style.setProperty('--scroll-charge-energy', power.toFixed(2));
                previous = now;
            }
            frame = requestAnimationFrame(tick);
        }
        function charge() {
            const delta = scrollY - lastY;
            lastY = scrollY;
            if (!canRun() || Math.abs(delta) < .5) return;
            const now = performance.now(), speed = Math.abs(delta) / Math.max(16, Math.min(80, now - lastInput));
            if (pulse && now < pulse.start + pulse.flight) pulse.target = centre() ?? pulse.target;
            energy = Math.min(1, Math.max(now < until ? energy : 0, .38 + speed * .32));
            direction = delta < 0 ? -1 : 1; lastInput = now;
            until = now + 1150;
            if (!frame) { phase = 0; previous = 0; frame = requestAnimationFrame(tick); }
        }
        function sync() { if (!canRun()) rest(); lastY = scrollY; }
        window.addEventListener('scroll', charge, { passive: true });
        window.addEventListener('pagehide', function () { suspended = true; rest(); });
        window.addEventListener('pageshow', function () { suspended = false; sync(); });
        finePointer.addEventListener('change', sync);
        contrast.addEventListener('change', sync);
        motionListeners.push(sync); sync();
        return { centre, strike };
    }

    function init() {
        initBrandName();
        document.querySelectorAll('.animate-on-scroll, .animate-slide-left, .animate-slide-right, .animate-scale, .animate-flip').forEach(function (el) {
            el.classList.add('animate-visible');
        });
        syncMotion();
        initTitleTyping();
        initMotion();
        initPhotoGuides();
        initPointerDepth();
        formatNames();
        document.addEventListener('i18n:applied',formatNames);
        initOrbit();
        initSignature();
        initHeroCarousel();
        // site.js adds a seamless second group to the activity reel.
        requestAnimationFrame(initVisibleEffects);
        initLightning(initScrollCharge());
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
