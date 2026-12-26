/* Chromatic titles, hero slideshow, circuit pulses and scroll charging. */
(function () {
    'use strict';

    var preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    var motionListeners = [];

    function motionEnabled() { return !preference.matches; }
    function syncMotion() {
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

            // The place name rides with the school name, so the break goes
            // after the bracket rather than before it. German and Italian
            // close on the bracket — those stay one run and wrap on their own.
            function split(text) {
                var cut = text.indexOf(')');
                if (cut > 0 && cut < text.length - 1) {
                    return [text.slice(0, cut + 1), text.slice(cut + 1).trim()];
                }
                return [text];
            }

            function render() {
                var text = intended();
                el.textContent = '';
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
                    timer = setTimeout(start, 7200);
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
                    if (!timer) start();
                } else {
                    stop();
                }
            }

            function render() {
                stop();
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
                if (el.matches('.journey-item')) el.classList.add('in-view');
                play(el, [
                    { opacity: 0.85, transform: 'translateY(12px)' },
                    { opacity: 1, transform: 'translateY(0)' }
                ], { duration: 420, delay: (index % 4) * 38, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' });
                if (el.matches('.team-console')) {
                    el.querySelectorAll('.team-portrait img').forEach(function (portrait, i) {
                        play(portrait, [
                            { opacity: 0.9, transform: 'translateY(7px) scale(.96)' },
                            { opacity: 1, transform: 'translateY(0) scale(1)' }
                        ], { duration: 480, delay: 180 + i * 38, easing: 'ease-out', fill: 'backwards' });
                    });
                }
            });
        }, { threshold: 0.12, rootMargin: '0px 0px -24px 0px' });

        document.querySelectorAll('.page-heading__image, .section-title, .home-intro-title, .team-console, .line-card, .tech-card, .member-card, .mentor, .journey-item, .gallery-item, .video-card, .callout, .game-screen').forEach(function (el) {
            if (el.tagName !== 'H1') observer.observe(el);
        });

        motionListeners.push(function () {
            if (motionEnabled()) return;
            running.forEach(function (animation) { animation.cancel(); });
            running.clear();
        });
    }

    function initPointerDepth() {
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

    // The static links double as the accessible controls on a rotating double helix.
    function initPortraits() {
        const track = document.querySelector('.team-portraits');
        if (!track || !window.IntersectionObserver || !window.ResizeObserver || !CSS.supports('width','1cqw')) return;
        const people = Array.from(track.querySelectorAll('.team-portrait'));
        if (!people.length) return;
        const controls = document.querySelector('.portrait-controls');
        const position = controls.querySelector('.portrait-position');
        const focus = document.querySelector('.portrait-focus');
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        canvas.setAttribute('aria-hidden','true');
        track.prepend(canvas);
        // Coordinates are percentages of the track width. A half turn advances
        // one member. Recycle links only when they have faded out at the ends.
        const count = people.length, slots = Math.min(count,17);
        const stride = 90 / slots, pitch = Math.PI / (4*stride), radius = 17.6;
        let angle = 0, target = 0, selected = -1, frame = 0, last = 0, hold = 0, resume = 0;
        let drag, hover = -1, visible = false, moved = false, reading = false;
        const wrap = i => (i % count + count) % count;
        const height = (x,phase) => radius * Math.sin(phase) - .115*x;

        function drawHelix() {
            const spin = angle * Math.PI;
            ctx.clearRect(-50,-28,100,56);
            ctx.lineCap='round';
            // Cross-links join opposite points. Depth controls stroke and light.
            ctx.lineWidth=.19;
            for (let x=-49; x<=49; x+=2) {
                const phase = pitch*x+spin;
                const y = height(x,phase), opposite = height(x,phase+Math.PI);
                ctx.strokeStyle='rgba(126,192,255,'+(.1+.24*Math.abs(Math.sin(phase)))+')';
                ctx.beginPath();
                ctx.moveTo(x,y);
                ctx.lineTo(x,opposite);
                ctx.stroke();
            }
            const colours = ['102,243,252','187,153,255'];
            for (const front of [false,true]) {
                for (let side=0; side<2; side++) {
                    const colour = colours[side];
                    const phase = spin + side*Math.PI;
                    ctx.beginPath();
                    let pen=false;
                    for (let x=-50; x<=50; x+=.5) {
                        const t=pitch*x+phase;
                        if ((Math.cos(t)>=0)!==front) {pen=false;continue;}
                        if (pen) ctx.lineTo(x,height(x,t));
                        else ctx.moveTo(x,height(x,t));
                        pen=true;
                    }
                    ctx.lineWidth=front ? 1.8 : .88;
                    ctx.strokeStyle='rgba('+colour+','+(front ? .14 : .075)+')';
                    ctx.stroke();
                    ctx.lineWidth=front ? .48 : .27;
                    ctx.strokeStyle='rgba('+colour+','+(front ? 1 : .53)+')';
                    ctx.stroke();
                }
            }
        }
        function resize() {
            const width = Math.round(track.clientWidth * Math.min(2,devicePixelRatio));
            if (!width) return;
            canvas.width=width;
            canvas.height=Math.round(width*.55);
            ctx.setTransform(width/100,0,0,width/100,width/2,canvas.height/2);
            drawHelix();
        }
        function paint() {
            const highlighted = hover < 0 ? wrap(Math.round(angle)) : hover;
            if (highlighted !== selected) {
                selected = highlighted;
                const link = people[highlighted];
                focus.href = link.getAttribute('href');
                focus.querySelector('.portrait-caption').replaceChildren(link.querySelector('.team-portrait__name').cloneNode(true));
                position.textContent = String(selected+1).padStart(2,'0')+' / '+count;
                people.forEach((node,i)=>node.classList.toggle('is-current',i===highlighted));
            }
            drawHelix();
            people.forEach((node,i)=>{
                const offset = wrap(i-angle+count/2)-count/2;
                // Stagger neighbours along the curve so the faces separate at crossings.
                const phase = offset*(pitch*stride-Math.PI);
                const shift = 2.7*Math.sin(4*phase);
                const x = stride*offset+shift;
                const t = phase+pitch*shift;
                const depth = Math.cos(t);
                const fade = Math.max(0,Math.min(1,(slots/2-Math.abs(offset))*2));
                const size = (.84+.17*depth+(i===highlighted ? .11 : 0))*fade;
                node.style.transform = 'translate(-50%,-50%) translate('+x.toFixed(2)+'cqw,'+height(x,t).toFixed(2)+'cqw) scale('+size.toFixed(3)+')';
                node.style.opacity = fade*(i===highlighted ? 1 : .86+.14*depth);
                node.style.zIndex = i===highlighted ? 10 : Math.round(4+depth*3);
            });
        }
        function tick(now) {
            frame = 0;
            const elapsed = last ? Math.min(75,now-last) : 40;
            if (elapsed >= (Math.abs(target-angle)>.003 ? 15 : 40)) {
                last = now;
                if (Math.abs(target-angle)>.002) {
                    angle += (target-angle)*(1-Math.exp(-elapsed/115));
                } else if (hover>=0 || reading || panel.querySelector(':focus-visible') || now<hold) {
                    angle = target;
                    paint();
                    if (now<hold) resume=setTimeout(sync,hold-now);
                    return;
                } else angle = target = angle + elapsed/4600;
                paint();
            }
            frame = requestAnimationFrame(tick);
        }
        function sync() {
            cancelAnimationFrame(frame);
            clearTimeout(resume);
            frame=last=0;
            if (!visible || document.hidden || drag) return;
            if (!motionEnabled()) angle=target;
            else frame=requestAnimationFrame(tick);
            paint();
        }
        function choose(i) {
            hover = -1;
            target = i;
            hold = performance.now()+3500;
            sync();
        }
        people.forEach((node,i)=>{
            node.querySelector('img').draggable = node.draggable = false;
            node.addEventListener('pointerenter',e=>{
                if (drag || e.pointerType==='touch') return;
                hover=i;
                paint();
            });
            node.addEventListener('pointerleave',e=>{
                if (e.pointerType==='touch' || drag || hover!==i) return;
                hover=-1;
                sync();
            });
            node.addEventListener('focus',()=>{
                if (drag) return;
                choose(i+count*Math.round((angle-i)/count));
            });
        });
        controls.querySelectorAll('button').forEach(button=>button.addEventListener('click',()=>{
            choose(Math.round(target)+Number(button.dataset.direction));
        }));
        const panel=track.closest('.team-console');
        focus.addEventListener('pointerenter',()=>{reading=true;});
        focus.addEventListener('pointerleave',()=>{reading=false;sync();});
        focus.addEventListener('dragstart',e=>e.preventDefault());
        panel.addEventListener('keydown',e=>{
            if (!e.target.closest('.team-portraits,.portrait-controls,.portrait-focus') ||
                !['ArrowRight','ArrowLeft'].includes(e.key) || e.ctrlKey || e.altKey || e.metaKey) return;
            e.preventDefault();
            choose(Math.round(target)+(e.key==='ArrowLeft'?-1:1));
            if (e.target.closest('.team-portraits .team-portrait')) people[wrap(target)].focus({preventScroll:true});
        });
        panel.addEventListener('focusout',sync);
        track.addEventListener('pointerdown',e=>{
            if (!e.isPrimary || e.button!==0) return;
            moved=false;
            drag={id:e.pointerId,x:e.clientX,start:angle,unit:track.clientWidth/6,velocity:0,time:e.timeStamp};
            hover=-1;
            sync();
        });
        track.addEventListener('pointermove',e=>{
            if (!drag || drag.id!==e.pointerId) return;
            const delta=e.clientX-drag.x;
            if (!moved && Math.abs(delta)<6) return;
            if (!moved) track.setPointerCapture(e.pointerId);
            moved=true;
            const next = drag.start-delta/drag.unit;
            drag.velocity=(next-angle)/Math.max(12,e.timeStamp-drag.time);
            drag.time=e.timeStamp;
            angle=target=next;
            paint();
        });
        function release(e) {
            if (!drag || drag.id!==e.pointerId) return;
            const extra = moved && motionEnabled() && e.type==='pointerup' && e.timeStamp-drag.time<85
                ? Math.max(-1,Math.min(1,drag.velocity*65)) : 0;
            drag=null;
            choose(Math.round(angle+extra));
        }
        track.addEventListener('pointerup',release);
        track.addEventListener('pointercancel',release);
        track.addEventListener('lostpointercapture',release);
        track.addEventListener('pointerleave',e=>{if(!moved)release(e);});
        track.addEventListener('click',e=>{if(moved && e.detail) e.preventDefault();},true);
        track.classList.add('is-helix');
        new ResizeObserver(resize).observe(track);
        resize();
        controls.hidden=focus.hidden=false;
        paint();
        new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();}).observe(track);
        motionListeners.push(sync);
    }

    // A Fibonacci sphere distributes names evenly for any roster size. The same
    // projection drives the latitude lines, so dragging never detaches the labels.
    function initOrbit() {
        var stage = document.querySelector('.team-orbit');
        var roster = window.HRGRoster;
        if (!stage || !roster || !roster.length) return;
        var canvas = stage.querySelector('canvas'), ctx = canvas.getContext('2d');
        if (!ctx) return;
        var names = stage.querySelector('.orbit-names');
        var badge = stage.querySelector('.orbit-emblem');
        var width, height, radius, frame = 0, last = 0, visible = false;
        var crest = {x:0, cy:0, weight:0};
        var yaw = .45, pitch = -.18, vx = 0, vy = 0, drag = null, hover = false;
        var coaches = [], people = [], coachAngle = 0;
        roster.forEach(function (pair) {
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
                person.scale = .87 + person.z*.18;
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
                p.el.style.opacity = (.76 + .24*p.z).toFixed(2);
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
            crest.hw = crest.hh = badge.offsetWidth/2 + 5;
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
            stage.setPointerCapture(e.pointerId);
            drag=e;
            sync();
        });
        stage.addEventListener('pointermove',function (e) {
            if (!drag || drag.pointerId!==e.pointerId) return;
            var dx=(e.clientX-drag.clientX)/radius, dy=(e.clientY-drag.clientY)/radius;
            var dt=Math.max(12,e.timeStamp-drag.timeStamp)/1000;
            vx=Math.max(-4,Math.min(4,dx/dt));
            vy=Math.max(-3,Math.min(3,dy/dt));
            rotate(dx,dy);
            drag=e;
        });
        stage.addEventListener('lostpointercapture',function (e) {
            if (!drag || drag.pointerId!==e.pointerId) return;
            if (e.timeStamp-drag.timeStamp>90) vx=vy=0;
            drag=null;
            sync();
        });
        stage.addEventListener('keydown',function (e) {
            var steps={ArrowLeft:[-.34,0],ArrowRight:[.34,0],ArrowUp:[0,-.24],ArrowDown:[0,.24]};
            if (!Object.hasOwn(steps,e.key)) return;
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
        var footer = document.querySelector('.site-footer');
        if (!footer) return;
        var canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
        if (!ctx) return;
        canvas.className = 'signature';
        canvas.setAttribute('aria-hidden','true');
        footer.appendChild(canvas);

        var visible = false, frame = 0, last = 0, time = 0;
        var width, height, pitch, rows, scale, pointer, previousPoint, movement = false;
        var spacing, columns, shifts, speeds;
        var spectrum = [
            [0, '#28e4ff'], [.078, '#368aff'], [.155, '#7958ff'], [.225, '#c55bff'],
            [.31, '#ff40ab'], [.39, '#ff4460'], [.455, '#ff8b45'], [.54, '#ffe578'],
            [.61, '#b7ff57'], [.69, '#38e990'], [.76, '#13e7c2'], [.85, '#3ffff3'],
            [.89, '#c3fffc'], [.94, '#52faff']
        ];
        function resize() {
            if (!visible || document.hidden) return;
            var sameSize = width === canvas.clientWidth && height === canvas.clientHeight;
            width = canvas.clientWidth; height = canvas.clientHeight;
            if (!width || !height) return;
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
        // Keep only short numeric ranges when the canvas is released off screen.
        function sample(w, h, ratio) {
            scale = ratio;
            var name = 'PCMS-HRG';
            ctx.font = '700 100px "Space Grotesk", sans-serif';
            var size = Math.min(h * .77, 100 * w * .855 / ctx.measureText(name).width);
            ctx.font = '700 ' + size + 'px "Space Grotesk", sans-serif';
            ctx.textAlign = 'center';
            var metrics = ctx.measureText(name);
            ctx.fillText(name, w/2, (h + metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent)/2);
            var pixels = ctx.getImageData(0,0,w,h).data;
            var step = Math.max(2, Math.round(Math.max(2.35,width/269) * ratio));
            pitch = step / ratio;
            rows = [];
            for (var py = Math.floor(step/2); py < h; py += step) {
                var ranges = [], start = -1;
                for (var px = 0; px <= w; px++) {
                    var bright = px < w && pixels[(py*w+px)*4+3] > 105;
                    if (bright && start < 0) start = px;
                    if (!bright && start >= 0) { ranges.push(start/ratio, px/ratio); start = -1; }
                }
                rows.push({y:py/ratio, ranges:ranges});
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
            ctx.globalAlpha = .26;
            ctx.lineWidth = Math.min(1.1,pitch*.29);
            ctx.beginPath();
            rows.forEach(function (_,i) { trace(i,0,width); });
            ctx.stroke();
            ctx.globalAlpha = 1;
            ctx.lineWidth = pitch*.57;
            ctx.beginPath();
            rows.forEach(function (row,index) {
                for (var i=0;i<row.ranges.length;i+=2) trace(index,row.ranges[i],row.ranges[i+1]);
            });
            ctx.stroke();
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
            if (!rows || canvas.width===1 || width!==canvas.clientWidth || height!==canvas.clientHeight) resize();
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
        new ResizeObserver(function () {
            if (width!==canvas.clientWidth || height!==canvas.clientHeight) resize();
        }).observe(canvas);
        new IntersectionObserver(function (entries) {visible=entries[0].isIntersecting;sync();}).observe(canvas);
        document.fonts.ready.then(function () {
            if (!rows) return;
            rows = null;
            resize();
        });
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
            caption.textContent = slides[current].querySelector('img').alt;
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

    function initLightning() {
        var canvas = document.createElement('canvas');
        canvas.className = 'science-lightning';
        canvas.setAttribute('aria-hidden', 'true');
        var ctx = canvas.getContext('2d');
        if (!ctx) return;
        document.body.prepend(canvas);
        var width = 0, height = 0, frame = 0, previous = 0, timer = 0, suspended = false;
        var burst = null, burstNumber = 0;
        var circuits = [];
        function hash(n) { var value = Math.sin(n * 127.1 + 311.7) * 43758.5453; return (value - Math.floor(value)) * 2 - 1; }
        function noise(index, time, seed) {
            var step = Math.floor(time), blend = time - step;
            blend = blend * blend * (3 - 2 * blend);
            return hash(index + step * 97 + seed) * (1 - blend) + hash(index + (step + 1) * 97 + seed) * blend;
        }
        function route(points) {
            var segments = [], stops = [0], length = 0;
            for (var i = 1; i < points.length; i++) {
                var a = points[i - 1], b = points[i];
                var distance = Math.hypot(b[0] - a[0], b[1] - a[1]);
                segments.push({ a: a, dx: b[0] - a[0], dy: b[1] - a[1], start: length, length: distance });
                length += distance; stops.push(length);
            }
            return { points: points, segments: segments, stops: stops, length: length, branches: [] };
        }
        function position(path, distance) {
            var segment = path.segments.find(function (part) { return distance <= part.start + part.length; }) || path.segments[path.segments.length - 1];
            var along = Math.max(0, Math.min(segment.length, distance - segment.start));
            var fraction = along / segment.length;
            return { x: segment.a[0] + segment.dx * fraction, y: segment.a[1] + segment.dy * fraction,
                nx: -segment.dy / segment.length, ny: segment.dx / segment.length,
                corner: Math.min(along, segment.length - along) };
        }
        function drawTrace(path, branch) {
            ctx.strokeStyle = branch ? 'rgba(127,151,226,.17)' : 'rgba(108,191,246,.26)';
            ctx.lineWidth = .9;
            ctx.beginPath();
            path.points.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); });
            ctx.stroke();
            if (branch) {
                var end = path.points[path.points.length - 1];
                ctx.strokeRect(end[0] - 3, end[1] - 3, 6, 6);
            } else {
                path.branches.forEach(function (spur) {
                    var start = spur.points[0];
                    ctx.beginPath();
                    ctx.arc(start[0],start[1],6,0,Math.PI*2);
                    ctx.stroke();
                    ctx.fillStyle = '#86def366';
                    ctx.fillRect(start[0] - 2, start[1] - 2, 4, 4);
                    drawTrace(spur, true);
                });
            }
        }
        function buildCircuits() {
            var w = width, h = height, bevel = Math.min(36, w * .04, h * .055);
            // The visible copper traces and the pulses share these exact paths.
            // Horizontal buses, 45-degree bends and return legs replace falling bolts.
            circuits = [
                route([[-24, h * .84], [w * .08, h * .84], [w * .08 + bevel, h * .84 - bevel],
                    [w * .08 + bevel, h * .55 + bevel], [w * .08 + bevel * 2, h * .55],
                    [w * .30, h * .55], [w * .30 + bevel, h * .55 - bevel],
                    [w * .30 + bevel, h * .30 + bevel], [w * .30 + bevel * 2, h * .30],
                    [w * .84, h * .30], [w * .84 + bevel, h * .30 - bevel],
                    [w * .84 + bevel, h * .16], [w + 24, h * .16]]),
                route([[w + 24, h * .43], [w * .78, h * .43], [w * .78 - bevel, h * .43 + bevel],
                    [w * .78 - bevel, h * .72 - bevel], [w * .78 - bevel * 2, h * .72],
                    [w * .45, h * .72], [w * .45 - bevel, h * .72 + bevel],
                    [w * .45 - bevel, h * .86 - bevel], [w * .45 - bevel * 2, h * .86],
                    [w * .17, h * .86], [w * .17 - bevel, h * .86 - bevel],
                    [w * .17 - bevel, h * .65 + bevel], [w * .17 - bevel * 2, h * .65], [-24, h * .65]])
            ];
            circuits.forEach(function (path, index) {
                [4, 8].forEach(function (joint, branchIndex) {
                    var p = path.points[joint], direction = index ? -1 : 1;
                    var reach = Math.min(100, w * .13) * (branchIndex ? -1 : 1);
                    var spur = route([p, [p[0], p[1] - direction * bevel],
                        [p[0] + direction * bevel, p[1] - direction * bevel * 2],
                        [p[0] + direction * bevel + reach, p[1] - direction * bevel * 2]]);
                    spur.junction = path.stops[joint];
                    path.branches.push(spur);
                });
            });
        }
        function paintBolt(points, strength, branch) {
            var a = points[0], b = points[points.length - 1];
            var gradient = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
            gradient.addColorStop(0, branch ? '#8fffee' : 'rgba(68,130,255,0)');
            gradient.addColorStop(.25, '#3b73ff'); gradient.addColorStop(.52, '#9c6fff');
            gradient.addColorStop(.78, '#fa80cb');
            gradient.addColorStop(1, branch ? 'rgba(151,190,255,0)' : '#8bfff1');
            ctx.beginPath(); points.forEach(function (p, i) { if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); });
            ctx.lineJoin = 'round'; ctx.lineCap = 'round';
            ctx.strokeStyle = gradient; ctx.shadowColor = '#4e6bff'; ctx.shadowBlur = branch ? 0 : 18;
            ctx.globalAlpha = strength * .42; ctx.lineWidth = branch ? 4 : 10; ctx.stroke();
            ctx.shadowBlur = 0; ctx.globalAlpha = strength; ctx.lineWidth = branch ? 1.6 : 3.4; ctx.stroke();
            ctx.strokeStyle = '#f0feff'; ctx.globalAlpha = strength * (branch ? .65 : .97);
            ctx.lineWidth = branch ? .65 : 1.45; ctx.stroke();
        }
        function discharge(a, b, seed, time, strength, split) {
            var points = [a];
            function subdivide(from, to, roughness, depth, key) {
                if (!depth) { points.push(to); return; }
                var dx = to.x - from.x, dy = to.y - from.y, length = Math.hypot(dx, dy) || 1;
                var offset = noise(key, time * 12, seed) * roughness;
                var middle = { x: (from.x + to.x) / 2 - dy / length * offset,
                    y: (from.y + to.y) / 2 + dx / length * offset };
                subdivide(from, middle, roughness * .56, depth - 1, key * 2 + 1);
                subdivide(middle, to, roughness * .56, depth - 1, key * 2 + 2);
            }
            subdivide(a, b, Math.hypot(b.x - a.x, b.y - a.y) * .24, 4, 1);
            paintBolt(points, strength, true);
            if (split) {
                var root = points[6], dx = b.x - a.x, dy = b.y - a.y;
                var side = hash(seed + 17) > 0 ? 1 : -1;
                discharge(root, { x: root.x + dx * .4 - dy * side * .36,
                    y: root.y + dy * .4 + dx * side * .36 }, seed + 71, time, strength * .65, false);
            }
        }
        function filament(path, head, tail, seed, time, strength, branch) {
            var start = Math.max(0, head - tail), end = Math.min(path.length, head);
            if (end - start < 2) return;
            var samples = [start, end];
            for (var d = Math.ceil(start / 5) * 5; d < end; d += 5) samples.push(d);
            // Include every corner so a bolt cannot cut diagonally across a bend.
            path.stops.forEach(function (stop) { if (stop > start && stop < end) samples.push(stop); });
            samples.sort(function (a, b) { return a - b; });
            var points = samples.map(function (distance) {
                var p = position(path, distance);
                var envelope = Math.sin((distance - start) / (end - start) * Math.PI);
                var spread = Math.min(1, p.corner / 14) * envelope * (branch ? .6 : 1);
                // Fine irregular filaments hug the conductor, including at corners.
                var jitter = (noise(Math.floor(distance / 23), time * 10, seed) * 10
                    + noise(Math.floor(distance / 5), time * 18, seed + 53) * 4.7) * spread;
                return { x: p.x + p.nx * jitter, y: p.y + p.ny * jitter, distance: distance };
            });
            paintBolt(points, strength, branch);
            if (!branch) {
                var spacing = width < 768 ? 45 : 70;
                for (var anchor = Math.ceil(start / spacing) * spacing; anchor < end; anchor += spacing) {
                    var age = (head - anchor) / tail;
                    var power = Math.sin(Math.min(1, age) * Math.PI) * strength;
                    if (power < .08) continue;
                    var origin = points.find(function (p) { return Math.abs(p.distance - anchor) < .01; });
                    if (!origin) continue;
                    var at = position(path, anchor), key = Math.round(anchor / spacing), side = key % 2 ? 1 : -1;
                    var reach = Math.min(196, width * .30) * (.55 + Math.abs(hash(seed + key)) * .45);
                    var forward = reach * (.22 + Math.abs(hash(key + 37)) * .35);
                    // Branches leave the moving trunk on both sides, then split again.
                    discharge(origin, { x: origin.x + at.nx * reach * side + at.ny * forward,
                        y: origin.y + at.ny * reach * side - at.nx * forward }, seed + key * 29, time, power * .88, true);
                }
            }
            var b = points[points.length - 1];
            if (head <= path.length) {
                if (!branch) {
                    // A moving corona lights only the junction the bolt is crossing.
                    var size = Math.min(width*.14,90);
                    var glow = ctx.createRadialGradient(b.x,b.y,0,b.x,b.y,size);
                    glow.addColorStop(0,'#eafcff');
                    glow.addColorStop(.09,'#70eaffbb');
                    glow.addColorStop(.36,'#496eff77');
                    glow.addColorStop(1,'#1b37ff00');
                    ctx.fillStyle = glow;
                    ctx.globalAlpha = strength;
                    ctx.fillRect(b.x-size,b.y-size,2*size,2*size);
                }
                ctx.fillStyle = '#cefff6'; ctx.shadowColor = '#65f8ff'; ctx.shadowBlur = 9;
                ctx.globalAlpha = strength; ctx.beginPath(); ctx.arc(b.x, b.y, branch ? 1 : 1.6, 0, Math.PI * 2); ctx.fill();
            }
        }
        function render(now) {
            ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.shadowBlur = 0;
            ctx.clearRect(0, 0, width, height);
            // These short paths cost less to redraw than a second viewport buffer.
            circuits.forEach(function (path) { drawTrace(path, false); });
            if (!burst || !burst.started) return;
            ctx.globalCompositeOperation = 'lighter';
            var progress = Math.max(0, Math.min(1, (now - burst.started) / burst.duration));
            var strength = Math.min(1, progress / .08, (1 - progress) / .21);
            var path = circuits[burst.route], tail = Math.min(680, width * .72);
            var head = progress * (path.length + tail), time = now / 1000;
            // A thin leader reaches each junction just before the main stroke.
            var lead = Math.min(145, width*.18);
            filament(path,head+lead,lead*1.3,burst.seed+17,time,strength*.75,true);
            filament(path,head,tail,burst.seed,time,strength,false);
            path.branches.forEach(function (spur, branchIndex) {
                var travel = head - spur.junction;
                var key = burst.seed + branchIndex*31;
                filament(spur, travel, tail*.44, key, time, strength*.9, true);
                // Discharge into the junction, then send a fan of forks back along the circuit.
                var echo = (travel-spur.length)/(tail*.8);
                if (echo>0 && echo<1) {
                    var power = strength * Math.min(1,echo*6) * (1-echo*echo);
                    var length = tail*.36;
                    filament(path,spur.junction-echo*tail*.77+length,length,key+7,time,power,true);
                    var joint = position(path,spur.junction);
                    var reach = Math.min(238,width*.34) * (1-Math.pow(1-echo,6));
                    for (var ray=0;ray<5;ray++) {
                        var angle = ray*1.257 + hash(key+ray)*.46;
                        var r = reach*(.78+.22*hash(key+ray+12));
                        discharge(joint,{x:joint.x+Math.cos(angle)*r,y:joint.y+Math.sin(angle)*r},
                            key+41*ray,time,power,true);
                    }
                    var radius = reach*.52 + 7;
                    var flash = ctx.createRadialGradient(joint.x,joint.y,0,joint.x,joint.y,radius);
                    flash.addColorStop(0,'#ecffff');
                    flash.addColorStop(.12,'#80faffac');
                    flash.addColorStop(.48,'#763cff62');
                    flash.addColorStop(1,'#540aff00');
                    ctx.globalAlpha = power;
                    ctx.fillStyle = flash;
                    ctx.fillRect(joint.x-radius,joint.y-radius,radius*2,radius*2);
                }
            });
            ctx.globalAlpha = 1; ctx.shadowBlur = 0;
        }
        function canRun() { return motionEnabled() && !document.hidden && !suspended; }
        function schedule(delay) {
            if (!canRun() || timer || frame) return;
            timer = setTimeout(function () {
                timer = 0;
                if (!canRun()) return;
                burst = { route: burstNumber++ % circuits.length, seed: 13 + burstNumber * 71,
                    started: 0, duration: 1350 + Math.random() * 300 };
                frame = requestAnimationFrame(tick);
            }, delay);
        }
        function tick(now) {
            frame = 0;
            if (!canRun()) return;
            if (!burst.started) burst.started = now;
            if (now - burst.started >= burst.duration) {
                burst = null; previous = 0; render(now);
                schedule(6800 + Math.random() * 4800);
                return;
            }
            if (!previous || now - previous >= 40) { previous = now; render(now); }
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
            if (width === document.documentElement.clientWidth && Math.abs(innerHeight-height) < 100) return;
            width = document.documentElement.clientWidth; height = innerHeight;
            var ratio = Math.min(devicePixelRatio || 1, 1.15, Math.sqrt(1350000 / (width * height || 1)));
            canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
            buildCircuits();
            ctx.setTransform(ratio, 0, 0, ratio, 0, 0); render(performance.now());
        }
        window.addEventListener('resize', resize);
        window.addEventListener('pagehide', function () { suspended = true; sync(); });
        window.addEventListener('pageshow', function () { suspended = false; sync(); });
        motionListeners.push(sync); sync();
    }

    function initScrollCharge() {
        var root = document.documentElement;
        var frame = 0, previous = 0, phase = 0, energy = 0, direction = 1;
        var lastY = scrollY, lastInput = performance.now(), until = 0, suspended = false;
        function canRun() { return motionEnabled() && finePointer.matches && !document.hidden && !suspended; }
        function rest() {
            cancelAnimationFrame(frame); frame = 0; previous = 0; until = 0; energy = 0;
            root.style.setProperty('--scroll-charge-energy', '0');
            root.style.removeProperty('--scroll-wave');
            root.style.removeProperty('--scroll-counter');
        }
        function tick(now) {
            frame = 0;
            if (!canRun() || now >= until) { rest(); return; }
            if (!previous || now - previous >= 40) {
                var fade = Math.min(1, (until - now) / 1200);
                var power = energy * fade * fade * (3 - 2 * fade);
                var delta = previous ? Math.min(now - previous, 80) : 0;
                phase = (phase + delta * (.0006 + power*.00045)) % 1;
                var wave = direction > 0 ? phase : 1 - phase;
                root.style.setProperty('--scroll-wave', (wave*136-18).toFixed(1)+'%');
                root.style.setProperty('--scroll-counter', (118-wave*136).toFixed(1)+'%');
                root.style.setProperty('--scroll-charge-energy', power.toFixed(2));
                previous = now;
            }
            frame = requestAnimationFrame(tick);
        }
        function charge() {
            var delta = scrollY - lastY;
            lastY = scrollY;
            if (!canRun() || Math.abs(delta) < .5) return;
            var now = performance.now(), speed = Math.abs(delta) / Math.max(16, Math.min(80, now - lastInput));
            energy = Math.min(1, Math.max(energy, .38 + speed * .32));
            direction = delta < 0 ? -1 : 1; lastInput = now;
            until = now + 1800;
            if (!frame) { phase = .22; previous = 0; frame = requestAnimationFrame(tick); }
        }
        function sync() { if (!canRun()) rest(); lastY = scrollY; }
        window.addEventListener('scroll', charge, { passive: true });
        window.addEventListener('pagehide', function () { suspended = true; rest(); });
        window.addEventListener('pageshow', function () { suspended = false; sync(); });
        finePointer.addEventListener('change', sync);
        motionListeners.push(sync); sync();
    }

    function init() {
        initBrandName();
        document.querySelectorAll('.animate-on-scroll, .animate-slide-left, .animate-slide-right, .animate-scale, .animate-flip').forEach(function (el) {
            el.classList.add('animate-visible');
        });
        syncMotion();
        initTitleTyping();
        initMotion();
        initPointerDepth();
        formatNames();
        document.addEventListener('i18n:applied',formatNames);
        initPortraits();
        initOrbit();
        initSignature();
        initHeroCarousel();
        // site.js adds a seamless second group to the activity reel.
        requestAnimationFrame(initVisibleEffects);
        initLightning();
        initScrollCharge();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
