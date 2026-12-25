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
                characters.forEach(function (character, index) {
                    character.style.setProperty('--ink-delay', (-index / characters.length * 4).toFixed(3) + 's');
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

    function initHeroNetwork() {
        var hero = document.querySelector('.hero');
        if (!hero || !('IntersectionObserver' in window) || !('ResizeObserver' in window)) return;
        var canvas = document.createElement('canvas');
        var context = canvas.getContext('2d');
        if (!context) return;
        canvas.className = 'hero-network';
        canvas.setAttribute('aria-hidden', 'true');
        hero.appendChild(canvas);

        var width = 0, height = 0, frame = 0, previous = 0, elapsed = 0;
        var visible = false, suspended = false, pointer = null;
        var nodes = [];

        function render() {
            context.clearRect(0, 0, width, height);
            var time = elapsed / 1000;
            // Asymmetric angular paths carry light across the lower image.
            var paths = [
                [[0.3, 0.96], [0.55, 0.96], [0.72, 0.65], [1.08, 0.65]],
                [[0.62, 1.04], [0.78, 0.76], [0.94, 0.76], [1.08, 0.48]],
                [[0.48, 0.91], [0.68, 0.91], [0.84, 0.60], [1.04, 0.60]]
            ];
            paths.forEach(function (path, i) {
                var points = path.map(function (p) { return { x: p[0] * width, y: p[1] * height }; });
                var color = i === 1 ? '185,120,255' : '92,233,255';
                context.beginPath();
                points.forEach(function (p, j) { if (j) context.lineTo(p.x, p.y); else context.moveTo(p.x, p.y); });
                context.lineWidth = 0.8;
                context.strokeStyle = 'rgba(' + color + ',.17)';
                context.stroke();
                var progress = (time * 0.16 + i * 0.92) % (points.length - 1);
                var segment = Math.floor(progress), amount = progress - segment;
                var from = points[segment], to = points[segment + 1];
                var x = from.x + (to.x - from.x) * amount;
                var y = from.y + (to.y - from.y) * amount;
                context.save();
                context.strokeStyle = 'rgba(' + color + ',.9)';
                context.shadowColor = context.strokeStyle;
                context.shadowBlur = 12;
                context.lineWidth = 2;
                context.beginPath();
                context.moveTo(x - (to.x - from.x) * 0.1, y - (to.y - from.y) * 0.1);
                context.lineTo(x, y);
                context.stroke();
                context.fillStyle = '#e1faff';
                context.fillRect(x - 1.5, y - 1.5, 3, 3);
                context.restore();
            });
            nodes.forEach(function (node, i) {
                var x = node.x * width + Math.sin(time * 0.35 + node.phase) * 20;
                var y = (0.45 + node.y * 0.5) * height + Math.cos(time * 0.28 + node.phase) * 14;
                var near = pointer && Math.hypot(x - pointer.x, y - pointer.y) < 150;
                context.fillStyle = near ? '#e2b2ff' : 'rgba(136,224,255,.55)';
                context.beginPath();
                context.arc(x, y, near ? 2.8 : 1.2, 0, Math.PI * 2);
                context.fill();
            });
        }

        function canRun() { return visible && !suspended && !document.hidden && motionEnabled(); }
        function tick(now) {
            frame = 0;
            if (!canRun()) return;
            if (!previous || now - previous >= 32) {
                elapsed += previous ? Math.min(now - previous, 80) : 0;
                previous = now;
                render();
            }
            frame = requestAnimationFrame(tick);
        }
        function sync() {
            canvas.hidden = !motionEnabled();
            if (canRun()) {
                if (!frame) { previous = 0; frame = requestAnimationFrame(tick); }
            } else {
                cancelAnimationFrame(frame);
                frame = 0;
                previous = 0;
                pointer = null;
            }
        }
        function resize() {
            width = hero.clientWidth;
            height = hero.clientHeight;
            var ratio = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = Math.round(width * ratio);
            canvas.height = Math.round(height * ratio);
            context.setTransform(ratio, 0, 0, ratio, 0, 0);
            nodes = [];
            for (var i = 0; i < (width < 600 ? 8 : 16); i++) {
                nodes.push({ x: (i * 0.618 + 0.05) % 1, y: (i * 0.317 + 0.12) % 1, phase: i * 2.399 });
            }
            render();
        }
        hero.addEventListener('pointermove', function (event) {
            if (!canRun() || !finePointer.matches || event.pointerType === 'touch') return;
            var box = hero.getBoundingClientRect();
            pointer = { x: event.clientX - box.left, y: event.clientY - box.top };
        }, { passive: true });
        hero.addEventListener('pointerleave', function () { pointer = null; });
        hero.addEventListener('pointercancel', function () { pointer = null; });
        new ResizeObserver(resize).observe(hero);
        new IntersectionObserver(function (entries) {
            visible = entries[0].isIntersecting;
            sync();
        }).observe(hero);
        document.addEventListener('visibilitychange', sync);
        document.addEventListener('i18n:applied', sync);
        window.addEventListener('pagehide', function () { suspended = true; sync(); });
        window.addEventListener('pageshow', function () { suspended = false; sync(); });
        motionListeners.push(sync);
        resize();
        sync();
    }

    function initVisibleEffects() {
        function visibility() { document.documentElement.classList.toggle('motion-suspended', document.hidden); }
        document.addEventListener('visibilitychange', visibility);
        visibility();
        var elements = document.querySelectorAll('.honour-card, .activity-loop');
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
        var counter = nav.querySelector('.hero-slide-count');
        var current = 0, timer = 0, visible = true, suspended = false;
        var caption = media.querySelector('.hero-caption');
        media.style.setProperty('--photo-count', slides.length);
        function describe() {
            caption.textContent = slides[current].querySelector('img').alt;
            media.style.setProperty('--photo-index', current);
        }
        document.addEventListener('i18n:applied', describe);
        describe();
        function preload(index) {
            var img = slides[index].querySelector('img');
            img.loading = 'eager';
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
                timer = setTimeout(function () { show(current + 1); }, interval);
            }
        }
        function show(index) {
            current = (index + slides.length) % slides.length;
            preload(current);
            slides.forEach(function (slide, i) {
                slide.classList.toggle('is-active', i === current);
                slide.setAttribute('aria-hidden', String(i !== current));
            });
            counter.textContent = String(current + 1).padStart(2, '0') + ' / ' + String(slides.length).padStart(2, '0');
            describe();
            preload((current + 1) % slides.length);
            schedule();
        }
        nav.querySelector('.hero-slide-prev').addEventListener('click', function () { show(current - 1); });
        nav.querySelector('.hero-slide-next').addEventListener('click', function () { show(current + 1); });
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
        preload(1);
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
            width = document.documentElement.clientWidth; height = innerHeight;
            var ratio = Math.min(devicePixelRatio || 1, 1.5);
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
        initHeroNetwork();
        initHeroCarousel();
        initVisibleEffects();
        initLightning();
        initScrollCharge();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
