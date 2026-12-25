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
                // Highlight one character at a time without hiding the heading.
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
                    var scan = document.createElement('span');
                    scan.className = 'team-scan';
                    scan.setAttribute('aria-hidden', 'true');
                    var beam = document.createElement('span');
                    beam.className = 'team-scan__beam';
                    scan.appendChild(beam);
                    el.appendChild(scan);
                    play(beam, [
                        { transform: 'translateY(-64px)', opacity: 0 },
                        { opacity: 1, offset: 0.12 },
                        { opacity: 1, offset: 0.85 },
                        { transform: 'translateY(' + el.clientHeight + 'px)', opacity: 0 }
                    ], { duration: 2000, delay: 180, easing: 'linear' });
                    el.querySelectorAll('.team-portrait').forEach(function (portrait, i) {
                        play(portrait, [
                            { opacity: 0.9, transform: 'translateY(7px) scale(.96)' },
                            { opacity: 1, transform: 'translateY(0) scale(1)' }
                        ], { duration: 480, delay: 180 + i * 38, easing: 'ease-out', fill: 'backwards' });
                    });
                }
            });
        }, { threshold: 0.12, rootMargin: '0px 0px -24px 0px' });

        document.querySelectorAll('.page-heading__image, .section-title, .home-intro-title, .team-console, .line-card, .tech-card, .member-card, .coach-card, .contact-coach-card, .journey-item, .honour-card, .connect-card, .gallery-item, .video-card, .callout, .game-screen').forEach(function (el) {
            if (el.tagName !== 'H1') observer.observe(el);
        });

        motionListeners.push(function () {
            if (motionEnabled()) return;
            running.forEach(function (animation) { animation.cancel(); });
            running.clear();
        });
    }

    function initPointerDepth() {
        document.querySelectorAll('.team-console, .robot-showcase, .honour-card').forEach(function (el) {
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
        var yaw = .45, pitch = -.18, vx = 0, vy = 0, drag = null, hover = false;
        var people = roster.map(function (pair, i) {
            var el = document.createElement('span');
            el.className = 'orbit-name';
            ['en','zh-Hant'].forEach(function (lang,index) {
                var label = document.createElement('span');
                label.lang = lang;
                label.textContent = pair[index];
                el.appendChild(label);
            });
            names.appendChild(el);
            var y = (2*i+1)/roster.length - 1;
            return {el:el, a:i*2.399963, y:y, r:Math.sqrt(1-y*y)};
        });
        function draw() {
            if (!width || !height) return;
            var cs = Math.cos(pitch), sn = Math.sin(pitch);
            var cx = width/2, cy = height/2;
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

            // Project each label to its surface point, then relax intersecting
            // bounds. Near-side names move less and the emblem stays fixed.
            var labels = [{x:0, cy:0, hw:width*.19, hh:width*.08, weight:0}];
            people.forEach(function (person) {
                var a = person.a+yaw, z = person.r*Math.cos(a);
                person.z = z*cs-person.y*sn;
                person.scale = .87 + person.z*.18;
                person.weight = 1-person.z*.57;
                person.hw = person.w*person.scale/2 + (width<360 ? 1.5 : 3);
                person.hh = person.h*person.scale/2 + (width<360 ? 1 : 2);
                var targetX = radius*person.r*Math.sin(a);
                var targetY = radius*(person.y*cs+z*sn);
                // Keep neighbours on the same side of each other during slow rotation.
                var ease = person.x===undefined || drag || !motionEnabled() ? 1 : .32;
                person.x = ease===1 ? targetX : person.x+(targetX-person.x)*ease;
                person.cy = ease===1 ? targetY : person.cy+(targetY-person.cy)*ease;
                labels.push(person);
            });
            for (var pass=0;pass<18;pass++) {
                var touching = false;
                for (var u=1;u<labels.length;u++) {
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
                if (Math.abs(x)+p.hw>cx || Math.abs(y)+p.hh>cy) return false;
                for (var j=0;j<=index;j++) {
                    var b=labels[j];
                    if (Math.abs(x-b.x)<p.hw+b.hw-1 && Math.abs(y-b.cy)<p.hh+b.hh-1) return false;
                }
                return true;
            }
            people.forEach(function (p,index) {
                if (!fits(p,p.x,p.cy,index)) {
                    findSpace: for (var r=2;r<radius*2;r+=3) {
                        for (var j=0;j<16;j++) {
                            var x=p.x+Math.cos(j*Math.PI/8)*r, y=p.cy+Math.sin(j*Math.PI/8)*r;
                            if (fits(p,x,y,index)) { p.x=x; p.cy=y; break findSpace; }
                        }
                    }
                }
                p.el.style.opacity = (.76 + .24*p.z).toFixed(2);
                p.el.style.transform = 'translate3d('+p.x.toFixed(1)+'px,'+p.cy.toFixed(1)+'px,0) translate(-50%,-50%) scale('+p.scale.toFixed(3)+')';
            });
            badge.style.transform = 'perspective(740px) rotateX('+ (-pitch*12) +'deg) rotateY('+
                (11*Math.sin(yaw*2)) +'deg) rotateZ(-3deg)';
        }
        function tick(now) {
            frame=0;
            if (!visible || document.hidden || !motionEnabled() || drag) return;
            if (last && now-last<31) { frame=requestAnimationFrame(tick); return; }
            var dt = last ? Math.min(.05,(now-last)/1000) : 0;
            last = now;
            var decay = Math.exp(-dt*3.4);
            vx *= decay;
            vy *= decay;
            yaw += (vx+(hover ? 0 : .18))*dt;
            pitch = Math.max(-1.5,Math.min(1.5,pitch+vy*dt));
            draw();
            if (hover && Math.abs(vx)+Math.abs(vy)<.02) { last=0; return; }
            frame=requestAnimationFrame(tick);
        }
        function sync() {
            cancelAnimationFrame(frame);
            last=frame=0;
            if (visible && !document.hidden && !drag && motionEnabled()) frame=requestAnimationFrame(tick);
            else vx=vy=0;
        }
        function resize() {
            var dpr = Math.min(devicePixelRatio || 1,1.5);
            width = stage.clientWidth; height = stage.clientHeight;
            radius = Math.min(width*.404,height*.438);
            canvas.width = Math.round(width*dpr); canvas.height = Math.round(height*dpr);
            ctx.setTransform(dpr,0,0,dpr,0,0);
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
        new ResizeObserver(resize).observe(stage);
        new IntersectionObserver(function (entries) { visible=entries[0].isIntersecting; sync(); }).observe(stage);
        document.fonts.ready.then(resize);
        document.addEventListener('i18n:applied',resize);
        motionListeners.push(sync);
        resize();
    }

    // Horizontal traces carry the team name. A local spring follows the pointer,
    // then comes to rest. The footer costs no animation frames while idle.
    function initSignature() {
        var footer = document.querySelector('.site-footer');
        if (!footer) return;
        var canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
        if (!ctx) return;
        canvas.className = 'signature';
        canvas.setAttribute('aria-hidden','true');
        footer.appendChild(canvas);
        var width, height, pitch, rows, spacing, count, tension, velocity, frame=0;
        var visible=false, point=null, last=0, ink;
        function resize() {
            var dpr = Math.min(devicePixelRatio || 1,1.5);
            width=canvas.clientWidth; height=canvas.clientHeight;
            if (!width || !height) return;
            canvas.width=Math.round(width*dpr); canvas.height=Math.round(height*dpr);
            ctx.setTransform(dpr,0,0,dpr,0,0);
            pitch = Math.max(2.4,Math.min(5.2,width/220));
            spacing = Math.max(3,width/260);
            count=Math.ceil(width/spacing)+2;
            tension=new Float32Array(count);
            velocity=new Float32Array(count);
            ink=ctx.createLinearGradient(0,0,width,0);
            ['#45efff','#779aff','#cb82ff','#ff70b2','#ffcc72'].forEach(function (c,i) { ink.addColorStop(i/4,c); });
            // Sample the actual display font once per resize to locate the bright portions.
            var mask=document.createElement('canvas');
            mask.width=width; mask.height=height;
            var pen=mask.getContext('2d',{willReadFrequently:true});
            var name='PCMS-HRG';
            pen.font='700 100px "Space Grotesk", sans-serif';
            var size=Math.min(height*.81,100*width*.91/pen.measureText(name).width);
            pen.font='700 '+size+'px "Space Grotesk", sans-serif';
            pen.textAlign='center';
            var metrics=pen.measureText(name);
            pen.fillText(name,width/2,(height+metrics.actualBoundingBoxAscent-metrics.actualBoundingBoxDescent)/2);
            var alpha=pen.getImageData(0,0,width,height).data;
            rows=[];
            for (var y=pitch/2; y<height; y+=pitch) {
                var ranges=[], from=-1;
                for (var x=0;x<=width;x++) {
                    var bright=x<width && alpha[(Math.floor(y)*width+x)*4+3]>100;
                    if (bright && from<0) from=x;
                    if (!bright && from>=0) { ranges.push([from,x]); from=-1; }
                }
                rows.push({y:y,ranges:ranges});
            }
            draw();
        }
        function draw() {
            if (!rows) return;
            ctx.clearRect(0,0,width,height);
            function trace(y,a,b) {
                function at(x) {
                    var i=Math.floor(x/spacing);
                    return y+tension[i]+(tension[i+1]-tension[i])*(x/spacing-i);
                }
                ctx.moveTo(a,at(a));
                for (var i=Math.floor(a/spacing)+1;i*spacing<b;i++) ctx.lineTo(i*spacing,y+tension[i]);
                ctx.lineTo(b,at(b));
            }
            ctx.strokeStyle=ink;
            ctx.lineWidth=.8; ctx.globalAlpha=.17;
            ctx.beginPath();
            rows.forEach(function (row) { trace(row.y,0,width); });
            ctx.stroke();
            ctx.lineWidth=Math.max(1.5,pitch*.58);ctx.globalAlpha=.9;
            ctx.beginPath();
            rows.forEach(function (row) {
                row.ranges.forEach(function (pair) { trace(row.y,pair[0],pair[1]); });
            });
            ctx.stroke();
        }
        function tick(now) {
            frame=0;
            if (!visible || document.hidden || !motionEnabled() || !rows) return;
            var dt=last ? Math.min(1.6,(now-last)/16.67) : 1;
            last=now;
            var active=false;
            for (var i=0;i<count;i++) {
                var d=point ? (i*spacing-point.x)/Math.min(width*.13,125) : 0;
                var target=point ? (point.y-height*.56)*.37*Math.exp(-d*d*1.5)-height*.045*Math.exp(-d*d*4) : 0;
                velocity[i]=(velocity[i]+(target-tension[i])*.102*dt)*Math.pow(.77,dt);
                tension[i]+=velocity[i]*dt;
                if (Math.abs(velocity[i])>.02 || Math.abs(target-tension[i])>.075) active=true;
            }
            if (!active) { last=0; if (!point) tension.fill(0); }
            draw();
            if (active) frame=requestAnimationFrame(tick);
        }
        function wake() { if (visible && !frame && motionEnabled()) frame=requestAnimationFrame(tick); }
        function clear() { point=null; wake(); }
        function ripple(e) {
            var r=canvas.getBoundingClientRect();
            point={x:e.clientX-r.left,y:e.clientY-r.top};
            wake();
        }
        canvas.addEventListener('pointerdown',ripple);
        canvas.addEventListener('pointermove',ripple);
        canvas.addEventListener('pointerleave',clear);
        canvas.addEventListener('pointercancel',clear);
        canvas.addEventListener('pointerup',function(e){ if(e.pointerType!=='mouse') clear(); });
        function sync() {
            canvas.classList.toggle('is-shifting',visible && !document.hidden && motionEnabled());
            if (!visible || document.hidden || !motionEnabled()) {
                cancelAnimationFrame(frame); frame=last=0; point=null;
                if (rows) { tension.fill(0); velocity.fill(0); draw(); }
            }
            if (visible && !rows) resize();
        }
        new ResizeObserver(function(){ if (visible) resize(); else rows=null; }).observe(canvas);
        new IntersectionObserver(function(entries){visible=entries[0].isIntersecting;sync();}).observe(canvas);
        document.fonts.ready.then(function() {if(visible)resize();});
        motionListeners.push(sync);
    }


    function initVisibleEffects() {
        function visibility() { document.documentElement.classList.toggle('motion-suspended', document.hidden); }
        document.addEventListener('visibilitychange', visibility);
        visibility();
        var elements = document.querySelectorAll('.honour-card, .activity-loop, .activity-slide');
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
        var backdrop = document.createElement('canvas');
        var trace = backdrop.getContext('2d');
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
            trace.strokeStyle = branch ? 'rgba(111,146,199,.14)' : 'rgba(100,169,204,.21)';
            trace.lineWidth = .75;
            trace.beginPath();
            path.points.forEach(function (p, i) { if (i) trace.lineTo(p[0], p[1]); else trace.moveTo(p[0], p[1]); });
            trace.stroke();
            if (branch) {
                var end = path.points[path.points.length - 1];
                trace.strokeRect(end[0] - 3, end[1] - 3, 6, 6);
            } else {
                path.branches.forEach(function (spur) {
                    var start = spur.points[0];
                    trace.strokeRect(start[0] - 2.5, start[1] - 2.5, 5, 5);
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
                drawTrace(path, false);
            });
        }
        function paintBolt(points, strength, branch) {
            var a = points[0], b = points[points.length - 1];
            var gradient = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
            gradient.addColorStop(0, branch ? '#8fffee' : 'rgba(68,130,255,0)');
            gradient.addColorStop(.25, '#688cff'); gradient.addColorStop(.52, '#ca83ff');
            gradient.addColorStop(.78, '#ff9bdf');
            gradient.addColorStop(1, branch ? 'rgba(151,190,255,0)' : '#8bfff1');
            ctx.beginPath(); points.forEach(function (p, i) { if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); });
            ctx.lineJoin = 'round'; ctx.lineCap = 'round';
            ctx.strokeStyle = gradient; ctx.shadowColor = '#777dff'; ctx.shadowBlur = branch ? 9 : 16;
            ctx.globalAlpha = strength * .35; ctx.lineWidth = branch ? 2.2 : 4.5; ctx.stroke();
            ctx.shadowBlur = branch ? 4 : 8; ctx.globalAlpha = strength; ctx.lineWidth = branch ? .85 : 1.5; ctx.stroke();
            ctx.shadowBlur = 0; ctx.strokeStyle = '#e4faff'; ctx.globalAlpha = strength * (branch ? .34 : .6);
            ctx.lineWidth = branch ? .25 : .45; ctx.stroke();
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
                var jitter = (noise(Math.floor(distance / 23), time * 11, seed) * 6
                    + noise(Math.floor(distance / 5), time * 19, seed + 53) * 3) * spread;
                return { x: p.x + p.nx * jitter, y: p.y + p.ny * jitter, distance: distance };
            });
            paintBolt(points, strength, branch);
            if (!branch) {
                var spacing = width < 768 ? 50 : 80;
                for (var anchor = Math.ceil(start / spacing) * spacing; anchor < end; anchor += spacing) {
                    var age = (head - anchor) / tail;
                    var power = Math.sin(Math.min(1, age) * Math.PI) * strength;
                    if (power < .08) continue;
                    var origin = points.find(function (p) { return Math.abs(p.distance - anchor) < .01; });
                    if (!origin) continue;
                    var at = position(path, anchor), key = Math.round(anchor / spacing), side = key % 2 ? 1 : -1;
                    var reach = Math.min(112, width * .22) * (.55 + Math.abs(hash(seed + key)) * .45);
                    var forward = reach * (.22 + Math.abs(hash(key + 37)) * .35);
                    // Branches leave the moving trunk on both sides, then split again.
                    discharge(origin, { x: origin.x + at.nx * reach * side + at.ny * forward,
                        y: origin.y + at.ny * reach * side - at.nx * forward }, seed + key * 29, time, power * .88, true);
                }
            }
            var b = points[points.length - 1];
            if (head <= path.length) {
                ctx.fillStyle = '#cefff6'; ctx.shadowColor = '#65f8ff'; ctx.shadowBlur = 9;
                ctx.globalAlpha = strength; ctx.beginPath(); ctx.arc(b.x, b.y, branch ? 1 : 1.6, 0, Math.PI * 2); ctx.fill();
            }
        }
        function render(now) {
            ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.shadowBlur = 0;
            ctx.clearRect(0, 0, width, height);
            ctx.drawImage(backdrop, 0, 0, width, height);
            if (!burst || !burst.started) return;
            ctx.globalCompositeOperation = 'lighter';
            var progress = Math.max(0, Math.min(1, (now - burst.started) / burst.duration));
            var strength = Math.min(1, progress / .08, (1 - progress) / .2);
            var path = circuits[burst.route], tail = Math.min(380, width * .48);
            var head = progress * (path.length + tail), time = now / 1000;
            filament(path, head, tail, burst.seed, time, strength, false);
            path.branches.forEach(function (spur, branchIndex) {
                filament(spur, head - spur.junction, tail * .45, burst.seed + branchIndex * 31, time, strength * .55, true);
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
                schedule(4200 + Math.random() * 2400);
                return;
            }
            if (!previous || now - previous >= 40) { previous = now; render(now); }
            frame = requestAnimationFrame(tick);
        }
        function sync() {
            canvas.hidden = !motionEnabled();
            if (canRun()) schedule(1600);
            else {
                cancelAnimationFrame(frame); clearTimeout(timer);
                frame = 0; timer = 0; previous = 0; burst = null; render(performance.now());
            }
        }
        function resize() {
            if (width === document.documentElement.clientWidth && Math.abs(innerHeight-height) < 100) return;
            width = document.documentElement.clientWidth; height = innerHeight;
            var ratio = Math.min(devicePixelRatio || 1, 1.15);
            canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
            backdrop.width = canvas.width; backdrop.height = canvas.height;
            trace.setTransform(ratio, 0, 0, ratio, 0, 0); buildCircuits();
            ctx.setTransform(ratio, 0, 0, ratio, 0, 0); render(performance.now());
        }
        window.addEventListener('resize', resize);
        document.addEventListener('visibilitychange', sync);
        window.addEventListener('pagehide', function () { suspended = true; sync(); });
        window.addEventListener('pageshow', function () { suspended = false; sync(); });
        motionListeners.push(sync); resize(); sync();
    }

    function initScrollCharge() {
        // The native thumb and rail share one charging clock; no extra control.
        var root = document.documentElement;
        var frame = 0, previous = 0, phase = 0, hue = 185, energy = 0, direction = 1;
        var lastY = scrollY, lastInput = performance.now(), until = 0, suspended = false;
        function canRun() { return motionEnabled() && finePointer.matches && !document.hidden && !suspended; }
        function rest() {
            cancelAnimationFrame(frame); frame = 0; previous = 0; until = 0; energy = 0;
            root.style.setProperty('--scroll-charge-alpha', '0');
            root.style.setProperty('--scroll-charge-energy', '0');
        }
        function tick(now) {
            frame = 0;
            if (!canRun() || now >= until) { rest(); return; }
            if (!previous || now - previous >= 32) {
                var fade = Math.min(1, (until - now) / 1200);
                var power = energy * fade * fade * (3 - 2 * fade);
                var delta = previous ? Math.min(now - previous, 80) : 0;
                // Scrub the branching arc frames faster under stronger charging.
                phase = (phase + delta * direction * (.007 + power * .02) + 24) % 24;
                hue = (hue + delta * (.022 + power * .04)) % 360;
                root.style.setProperty('--scroll-charge-frame', (Math.floor(phase) / 23 * 100).toFixed(3) + '%');
                root.style.setProperty('--scroll-rail-pulse', (.7 + Math.sin(phase / 24 * Math.PI * 2) * .3).toFixed(3));
                root.style.setProperty('--scroll-charge-alpha', power.toFixed(2));
                root.style.setProperty('--scroll-charge-energy', power.toFixed(2));
                root.style.setProperty('--scroll-charge-hue', hue.toFixed(1));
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
            if (!frame) { previous = 0; frame = requestAnimationFrame(tick); }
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
