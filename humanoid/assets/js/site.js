/* =========================================================================
   PCMS-HRG — site interactions
   Gallery lightbox · activity filters · activity reel · back-to-top
   ========================================================================= */
(function () {
    'use strict';

    var motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    var reduceMotion = motion.matches;
    motion.addEventListener('change', function () { reduceMotion = motion.matches; });
    var text = window.PCMSI18n.text;

    // Browsers limit line balancing to short paragraphs. Bind only a short
    // ending in longer prose, preserving emphasis even across an inline tag.
    function keepEndTogether(element) {
        const copy = element.textContent;
        if (copy.length < 45 || element.querySelector('.keep-phrase')) return;
        const match = copy.match(/(?:\p{Script=Han}{4,5}[。！？：…」）]*|\s[\p{Script=Latin}\d]{1,10} [\p{Script=Latin}\d]{1,3}[.!?)]*)\s*$/u);
        if (!match) return;
        let offset = copy.length - match[0].trimStart().length;
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
            const node = walker.currentNode;
            if (offset < node.length) {
                const end = document.createRange();
                end.selectNodeContents(element);
                end.setStart(node, offset);
                const phrase = document.createElement('span');
                phrase.className = 'keep-phrase';
                phrase.append(end.extractContents());
                element.append(phrase);
                break;
            }
            offset -= node.length;
        }
    }

    function formatCopy() {
        document.querySelectorAll('#page-main p[data-i18n], #page-main p[data-directory], .about-list li').forEach(keepEndTogether);
    }

    // Use only published gallery previews, avoid repeating the previous page's
    // photo, and do not redraw on language changes or while the reader scrolls.
    function initHeaderPhoto() {
        var slot = document.querySelector('[data-event-photo]');
        if (!slot) return;
        var previous, photos = window.HRGPhotos || [];
        try { previous = sessionStorage.getItem('hrg-photo'); } catch { /* optional */ }
        var pool = photos.filter(function (entry) { return entry[0] !== previous; });
        var entry = pool[Math.floor(Math.random()*pool.length)];
        var image = new Image();
        image.alt = '';
        image.className = 'page-heading__image';
        image.fetchPriority = 'high';
        image.onerror = function () {
            slot.querySelectorAll('.page-heading__companion').forEach(function (other) { other.remove(); });
            image.onerror = function () { slot.hidden=true; };
            slot.classList.remove('is-tall','is-wide');
            image.src = slot.dataset.eventPhoto;
        };
        if (entry) {
            var ratio = entry[1]/entry[2];
            slot.classList.toggle('is-wide',ratio>2.8);
            image.src = '../assets/img/events/'+entry[0];
            if (ratio<1) {
                // Use the space beside a portrait for another view of the same activity.
                slot.classList.add('is-tall');
                var directory = entry[0].split('/')[0];
                var related = photos.filter(function (photo) {
                    return photo[0].split('/')[0]===directory && photo[1]>photo[2] && photo[1]<2*photo[2];
                });
                if (related.length) {
                    var companion = new Image();
                    companion.alt = '';
                    companion.className = 'page-heading__image page-heading__companion';
                    companion.onerror = function () { companion.remove(); };
                    companion.src = '../assets/img/events/'+related[Math.floor(Math.random()*related.length)][0];
                    slot.appendChild(companion);
                }
            }
            try { sessionStorage.setItem('hrg-photo',entry[0]); } catch { /* optional */ }
        } else image.src = slot.dataset.eventPhoto;
        slot.appendChild(image);
    }


    // Each report keeps its original links, captions and order for the lightbox.
    // The narrow contact sheet loads independently of the 960 px display photos.
    function reportAlbum(gallery, title) {
        var frames = Array.from(gallery.querySelectorAll('.gallery-item'));
        var album = document.createElement('div');
        album.className = 'report-album';
        var strip = document.createElement('div');
        strip.className = 'report-strip';
        strip.setAttribute('role','group');
        strip.setAttribute('aria-labelledby',title.id);
        var src = frames[0].querySelector('img').src;
        var sheet = new URL('strip.webp',src).href;
        var selected = 0;
        var buttons = [];
        function choose(index) {
            frames[selected].hidden = true;
            buttons[selected].setAttribute('aria-pressed','false');
            selected = index;
            frames[index].hidden = false;
            buttons[index].setAttribute('aria-pressed','true');
            var thumb = buttons[index];
            strip.scrollTo({left:thumb.offsetLeft-(strip.clientWidth-thumb.offsetWidth)/2,
                behavior:reduceMotion ? 'instant' : 'smooth'});
        }
        frames.forEach(function (frame,index) {
            frame.classList.add('report-photo');
            frame.hidden = index!==0;
            var link = frame.querySelector('a');
            link.dataset.photoCount = (index+1)+' / '+frames.length;
            album.appendChild(frame);
            if (frames.length===1) return;
            var button = document.createElement('button');
            button.type = 'button';
            button.setAttribute('aria-pressed',String(index===0));
            var caption = frame.querySelector('figcaption');
            caption.id = title.id+'-caption-'+index;
            button.setAttribute('aria-labelledby',caption.id);
            var tile = new Image();
            tile.loading = 'lazy';
            tile.alt = '';
            tile.src = sheet;
            tile.style.width = frames.length*100+'%';
            tile.style.left = -index*100+'%';
            button.appendChild(tile);
            button.addEventListener('click', function () { choose(index); });
            buttons.push(button);
            strip.appendChild(button);
        });
        if (buttons.length) {
            strip.addEventListener('keydown',function (event) {
                if (event.key!=='ArrowLeft' && event.key!=='ArrowRight') return;
                event.preventDefault();
                choose((buttons.indexOf(event.target)+(event.key==='ArrowRight'?1:-1)+buttons.length)%buttons.length);
                buttons[selected].focus({preventScroll:true});
            });
            album.appendChild(strip);
        }
        gallery.remove();
        return album;
    }


    // Progressively enhance the complete reports. Keep one instance of each
    // image and each translated node so changing languages preserves open state.
    function initReports() {
        var reports = document.querySelectorAll('.activity-block');
        if (!reports.length) return;

        reports.forEach(function (report) {
            var gallery = report.querySelector('.gallery');
            var first = gallery && gallery.querySelector('.gallery-item');
            if (!first) return;
            gallery.querySelectorAll('.gallery-item > img').forEach(function (image) {
                var link = document.createElement('a');
                link.href = link.dataset.full = image.dataset.original || image.getAttribute('src');
                link.dataset.gallery = report.id;
                image.before(link);
                link.appendChild(image);
            });

            var preview = document.createElement('div');
            preview.className = 'report-preview';
            var lead = document.createElement('div');
            lead.className = 'report-lead';
            var title = report.querySelector('.activity-title');
            title.id = report.id + '-title';
            var toggle = document.createElement('button');
            toggle.type = 'button';
            toggle.className = 'report-toggle';
            toggle.setAttribute('aria-describedby', title.id);
            var content = document.createElement('div');
            content.className = 'report-content';
            content.id = report.id + '-content';
            toggle.setAttribute('aria-controls', content.id);

            preview.append(reportAlbum(gallery,title), lead);
            Array.from(report.children).forEach(function (child) {
                if (child.matches('.activity-header, .activity-meta, .pill-row, .activity-result')) {
                    lead.appendChild(child);
                } else content.appendChild(child);
            });
            lead.appendChild(toggle);
            report.append(preview, content);
            report.classList.add('has-preview');

            function label() {
                toggle.textContent = text(content.hidden ? 'Read story' : 'Close story');
            }
            function expand(open) {
                content.hidden = !open;
                toggle.setAttribute('aria-expanded', String(open));
                label();
            }
            expand(location.hash === '#' + report.id);
            toggle.addEventListener('click', function () {
                expand(content.hidden);
                var url = new URL(location.href);
                if (!content.hidden) url.hash = report.id;
                else if (url.hash === '#' + report.id) url.hash = '';
                history.replaceState(null, '', url);
                if (!content.hidden) report.scrollIntoView({block: 'start', behavior: reduceMotion ? 'instant' : 'smooth'});
            });
            document.addEventListener('i18n:applied', label);
            window.addEventListener('hashchange', function () {
                if (location.hash === '#' + report.id) {
                    expand(true);
                    report.scrollIntoView({ block: 'start' });
                }
            });
        });
    }

    // The profile tags are the single source of line membership, including overlaps.
    function initSquad() {
        var filter = document.querySelector('.squad-filter');
        if (!filter) return;
        var buttons = filter.querySelectorAll('button');
        var members = Array.from(document.querySelectorAll('#members .member-card'), function (card) {
            return {
                card: card,
                lines: Array.from(card.querySelectorAll('.line-tag'), function (tag) {
                    return tag.textContent.trim();
                })
            };
        });
        function matches(member, line) {
            if (member.card.hasAttribute('data-former')) return line === 'former';
            return line === 'all' || member.lines.includes(line);
        }
        function select(line) {
            buttons.forEach(function (button) {
                button.setAttribute('aria-pressed', String(button.dataset.squad === line));
            });
            members.forEach(function (member) { member.card.hidden = !matches(member, line); });
        }
        buttons.forEach(function (button) {
            var line = button.dataset.squad;
            button.querySelector('.squad-count').textContent = members.filter(function (member) {
                return matches(member, line);
            }).length;
            button.addEventListener('click', function () { select(line); });
        });
        select('all');
        filter.hidden = false;

        // A portrait link and browser history must also reach a filtered-out student.
        function reveal(hash) {
            var card = document.getElementById(hash.slice(1));
            if (card && card.hidden && card.matches('#members .member-card')) {
                select(card.hasAttribute('data-former') ? 'former' : 'all');
                card.scrollIntoView({ block: 'center' });
            }
        }
        document.querySelectorAll('a[href^="#member-"]').forEach(function (link) {
            link.addEventListener('click', function () { reveal(link.hash); });
        });
        window.addEventListener('hashchange', function () { reveal(location.hash); });
        reveal(location.hash);
    }

    function initReferenceTables() {
        var tables = document.querySelectorAll('.result-table');
        function updateLabels() {
            tables.forEach(function (table) {
                var labels = Array.from(table.tHead.rows[0].cells, function (cell) { return cell.textContent; });
                table.querySelectorAll('td').forEach(function (cell) {
                    cell.dataset.label = labels[cell.cellIndex];
                });
                table.classList.add('labelled');
            });
        }
        updateLabels();
        document.addEventListener('i18n:applied', updateLabels);

        var search = document.querySelector('.glossary-search');
        if (!search) return;
        search.hidden = false;
        function filterTerms() {
            var query = search.value.trim().toLocaleLowerCase();
            var count = 0;
            document.querySelectorAll('.glossary-tbody').forEach(function (body) {
                var shown = 0;
                Array.from(body.rows).forEach(function (row) {
                    row.hidden = !row.textContent.toLocaleLowerCase().includes(query);
                    if (!row.hidden) shown++;
                });
                body.closest('.col-md-6').hidden = !shown;
                count += shown;
            });
            document.querySelector('.glossary-empty').hidden = !!count;
        }
        search.addEventListener('input', filterTerms);
        document.addEventListener('i18n:applied', filterTerms);
    }


    function initLightbox() {
        var triggers = Array.prototype.slice.call(document.querySelectorAll('[data-full]'));
        if (!triggers.length) return;

        var box = document.createElement('div');
        box.className = 'lightbox';
        box.setAttribute('role', 'dialog');
        box.setAttribute('aria-modal', 'true');
        box.setAttribute('aria-label', 'Photo viewer');
        box.innerHTML =
            '<button class="lightbox-btn lightbox-close" type="button" aria-label="Close viewer"><i class="bi bi-x-lg"></i></button>' +
            '<button class="lightbox-btn lightbox-prev" type="button" aria-label="Previous photo"><i class="bi bi-chevron-left"></i></button>' +
            '<button class="lightbox-btn lightbox-next" type="button" aria-label="Next photo"><i class="bi bi-chevron-right"></i></button>' +
            '<figure class="lightbox-figure">' +
            '<img class="lightbox-img" alt="">' +
            '<figcaption class="lightbox-caption"></figcaption>' +
            '<span class="lightbox-counter"></span>' +
            '</figure>';
        document.body.appendChild(box);
        function translateViewer() {
            box.setAttribute('aria-label', text('Photo viewer'));
            box.querySelector('.lightbox-close').setAttribute('aria-label', text('Close viewer'));
            box.querySelector('.lightbox-prev').setAttribute('aria-label', text('Previous photo'));
            box.querySelector('.lightbox-next').setAttribute('aria-label', text('Next photo'));
        }
        translateViewer();
        document.addEventListener('i18n:applied', translateViewer);

        var img = box.querySelector('.lightbox-img');
        var cap = box.querySelector('.lightbox-caption');
        var counter = box.querySelector('.lightbox-counter');
        var group = [];
        var index = 0;
        var lastFocused = null;

        function show(i) {
            if (!group.length) return;
            index = (i + group.length) % group.length;
            var el = group[index];
            img.src = el.getAttribute('data-full');
            var caption = el.parentElement.querySelector('figcaption');
            img.alt = el.dataset.caption || (caption ? caption.textContent : '');
            cap.textContent = img.alt;
            counter.textContent = (index + 1) + ' / ' + group.length;
            if (!reduceMotion && img.animate) {
                img.animate([{ opacity: .78, transform: 'scale(.988)' }, { opacity: 1, transform: 'scale(1)' }],
                    { duration: 240, easing: 'ease-out' });
            }
        }

        function open(el) {
            var name = el.getAttribute('data-gallery') || '__all';
            group = triggers.filter(function (t) {
                return (t.getAttribute('data-gallery') || '__all') === name;
            });
            lastFocused = document.activeElement;
            show(group.indexOf(el));
            box.classList.add('is-open');
            box.querySelector('.lightbox-prev').hidden = group.length < 2;
            box.querySelector('.lightbox-next').hidden = group.length < 2;
            document.body.style.overflow = 'hidden';
            box.querySelector('.lightbox-close').focus();
        }

        function close() {
            box.classList.remove('is-open');
            document.body.style.overflow = '';
            img.removeAttribute('src');
            if (lastFocused) lastFocused.focus();
        }

        triggers.forEach(function (t) {
            t.addEventListener('click', function (e) {
                e.preventDefault();
                open(t);
            });
        });

        box.querySelector('.lightbox-close').addEventListener('click', close);
        box.querySelector('.lightbox-prev').addEventListener('click', function () { show(index - 1); });
        box.querySelector('.lightbox-next').addEventListener('click', function () { show(index + 1); });
        // Leave vertical scrolling and pinch zoom to the browser.
        var start;
        img.addEventListener('touchstart', function (e) {
            start = e.touches.length === 1 ? e.touches[0] : null;
        }, { passive: true });
        img.addEventListener('touchcancel', function () { start = null; });
        img.addEventListener('touchend', function (e) {
            if (!start || group.length < 2) return;
            var dx = e.changedTouches[0].clientX - start.clientX;
            var dy = e.changedTouches[0].clientY - start.clientY;
            start = null;
            if (Math.abs(dx) > Math.max(48, Math.abs(dy) * 1.5)) show(index + (dx > 0 ? -1 : 1));
        }, { passive: true });
        box.addEventListener('click', function (e) { if (e.target === box) close(); });

        document.addEventListener('keydown', function (e) {
            if (!box.classList.contains('is-open')) return;
            if (e.key === 'Escape') close();
            else if (e.key === 'ArrowLeft') show(index - 1);
            else if (e.key === 'ArrowRight') show(index + 1);
            else if (e.key === 'Tab') {
                // Keep focus inside the dialog.
                var focusables = box.querySelectorAll('button:not([hidden])');
                var first = focusables[0];
                var last = focusables[focusables.length - 1];
                if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
                else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
            }
        });
    }

    /* ---------------------------------------------------------------------
       Activity filters — chips carry data-filter, blocks carry data-category.
       --------------------------------------------------------------------- */
    function initFilters() {
        var chips = Array.prototype.slice.call(document.querySelectorAll('.filter-chip'));
        if (!chips.length) return;
        var blocks = Array.prototype.slice.call(document.querySelectorAll('[data-category]'));
        var empty = document.querySelector('.filter-empty');

        function apply(value, initial) {
            var shown = 0;
            blocks.forEach(function (b) {
                var cats = (b.getAttribute('data-category') || '').split(/\s+/);
                var match = value === 'all' || cats.indexOf(value) !== -1;
                b.hidden = !match;
                if (match) shown++;
            });
            if (empty) empty.classList.toggle('is-visible', shown === 0);
            if (!initial && !reduceMotion) {
                blocks.filter(function (b) { return !b.hidden && b.animate; }).slice(0, 3).forEach(function (block, i) {
                    block.animate([{ transform: 'translateY(12px)', opacity: .8 }, { transform: 'translateY(0)', opacity: 1 }],
                        { duration: 300, delay: 50 * i, easing: 'ease-out', fill: 'backwards' });
                });
            }
            chips.forEach(function (c) {
                c.setAttribute('aria-pressed', c.getAttribute('data-filter') === value ? 'true' : 'false');
            });
            if (history.replaceState) {
                var url = new URL(location.href);
                if (value === 'all') url.searchParams.delete('filter');
                else url.searchParams.set('filter', value);
                if (!initial) url.hash = '';
                history.replaceState(null, '', url);
            }
        }

        chips.forEach(function (c) {
            c.addEventListener('click', function () { apply(c.getAttribute('data-filter')); });
        });

        // A story link from the video section must work even after filtering.
        window.addEventListener('hashchange', function () {
            var linked = document.getElementById(location.hash.slice(1));
            if (linked && linked.matches('.activity-block[hidden]')) {
                apply('all', true);
                linked.scrollIntoView({ block: 'start' });
            }
        });
        var preset = new URLSearchParams(location.search).get('filter');
        if (preset && chips.some(function (c) { return c.getAttribute('data-filter') === preset; })) {
            var target = document.getElementById(location.hash.slice(1));
            if (!target || !target.dataset.category || target.dataset.category.split(' ').includes(preset)) {
                apply(preset, true);
            }
        }
    }

    /* ---------------------------------------------------------------------
       Home activity reel — clone one complete set for a mathematically exact
       seamless loop. Copies stay clickable, but are omitted from the tab
       order and accessibility tree to avoid repeating every activity.
       --------------------------------------------------------------------- */
    function initActivityLoop() {
        var loop = document.querySelector('.activity-loop');
        if (!loop) return;

        var track = loop.querySelector('.activity-loop__track');
        var group = track && track.querySelector('.activity-loop__group');
        var viewport = loop.querySelector('.activity-loop__viewport');
        if (!track || !group || !viewport) return;

        // Pair the lead photograph with two related views from the same event.
        var sets = new Map();
        (window.HRGPhotos || []).forEach(function (entry) {
            var folder = entry[0].split('/')[0];
            if (!sets.has(folder)) sets.set(folder,[]);
            sets.get(folder).push(entry[0]);
        });
        group.querySelectorAll('.activity-slide__photo').forEach(function (photo) {
            var src = photo.dataset.src.split('/events/')[1];
            var folder = src.split('/')[0], set = sets.get(folder);
            if (!set || set.length<3) return;
            var montage = document.createElement('span');
            montage.className = 'reel-montage';
            montage.setAttribute('aria-hidden','true');
            photo.before(montage);
            montage.appendChild(photo);
            set.filter(function (name) { return name!==src; }).slice(0,2).forEach(function (name) {
                var tile = document.createElement('span');
                var img = new Image();
                img.alt = '';
                img.loading = 'lazy';
                img.dataset.src = '../assets/img/events/'+folder+'/thumb/strip.webp';
                img.style.width = set.length*100+'%';
                img.style.left = -set.indexOf(name)*100+'%';
                tile.appendChild(img);
                montage.appendChild(tile);
            });
        });

        if (!track.querySelector('.activity-loop__group--clone')) {
            var clone = group.cloneNode(true);
            clone.classList.add('activity-loop__group--clone');
            clone.removeAttribute('role');
            clone.setAttribute('aria-hidden', 'true');
            Array.prototype.forEach.call(clone.querySelectorAll('[id]'), function (el) {
                el.removeAttribute('id');
            });
            Array.prototype.forEach.call(clone.querySelectorAll('a, button'), function (el) {
                el.setAttribute('tabindex', '-1');
            });
            track.appendChild(clone);
        }

        // Horizontal scrolling can trigger native lazy loading for the entire
        // track at startup. Fetch previews only when the reel approaches.
        function loadPreviews() {
            track.querySelectorAll('img[data-src]').forEach(function (img) {
                img.src = img.dataset.src;
                img.removeAttribute('data-src');
            });
        }
        if ('IntersectionObserver' in window) {
            var observer = new IntersectionObserver(function (entries) {
                if (!entries[0].isIntersecting) return;
                observer.disconnect();
                loadPreviews();
            }, { rootMargin: '450px 0px' });
            observer.observe(loop);
        } else loadPreviews();

        if (!reduceMotion) {
            var releaseTimer = 0;
            viewport.addEventListener('pointerdown', function () {
                window.clearTimeout(releaseTimer);
                loop.classList.add('is-dragging');
            }, { passive: true });

            function releaseDrag() {
                window.clearTimeout(releaseTimer);
                releaseTimer = window.setTimeout(function () {
                    loop.classList.remove('is-dragging');
                }, 900);
            }

            window.addEventListener('pointerup', releaseDrag, { passive: true });
            window.addEventListener('pointercancel', releaseDrag, { passive: true });
        }
    }

    /* ---------------------------------------------------------------------
       Back-to-top button.
       --------------------------------------------------------------------- */
    function initToTop() {
        var btn = document.createElement('button');
        btn.className = 'to-top';
        btn.type = 'button';
        function translateButton() { btn.setAttribute('aria-label', text('Back to top')); }
        translateButton();
        document.addEventListener('i18n:applied', translateButton);
        btn.innerHTML = '<i class="bi bi-arrow-up"></i>';
        document.body.appendChild(btn);

        btn.addEventListener('click', function () {
            window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
        });

        var ticking = false;
        window.addEventListener('scroll', function () {
            if (ticking) return;
            ticking = true;
            requestAnimationFrame(function () {
                btn.classList.toggle('is-visible', window.scrollY > 600);
                ticking = false;
            });
        }, { passive: true });
    }

    /* ---------------------------------------------------------------------
       Deep links into a filtered/collapsed activity still need to land
       below the sticky navigation.
       --------------------------------------------------------------------- */
    function initHashOffset() {
        if (!location.hash) return;
        var hash = location.hash;
        var target = document.getElementById(hash.slice(1));
        if (!target) return;
        // Fonts and translations change the height of reports above the linked event.
        if (target.classList.contains('activity-block')) {
            var controller = new AbortController();
            ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(function (type) {
                window.addEventListener(type, function () { controller.abort(); },
                    { once: true, passive: true, signal: controller.signal });
            });
            function alignReport() {
                document.fonts.ready.then(function () {
                    if (!controller.signal.aborted && location.hash === hash && !target.hidden) {
                        target.scrollIntoView({ behavior: 'instant', block: 'start' });
                    }
                    controller.abort();
                });
            }
            if (document.documentElement.dataset.lang) alignReport();
            else document.addEventListener('i18n:applied', alignReport, { once: true, signal: controller.signal });
            return;
        }
        requestAnimationFrame(function () {
            target.scrollIntoView({ behavior: 'auto', block: 'start' });
        });
    }

    // Keep mailto intact and add a separate, keyboard-accessible copy action.
    function initCopyEmail() {
        var links = document.querySelectorAll('.mail-line a[href^="mailto:"]');
        if (!links.length) return;
        // The async clipboard is unavailable on file:// and plain http, where
        // the site is often opened straight from disk — hence the fallback.
        function copy(text) {
            if (navigator.clipboard && window.isSecureContext) {
                return navigator.clipboard.writeText(text);
            }
            return new Promise(function (resolve, reject) {
                var ta = document.createElement('textarea');
                ta.value = text;
                ta.setAttribute('readonly', '');
                ta.style.position = 'fixed';
                ta.style.top = '-1000px';
                ta.style.opacity = '0';
                document.body.appendChild(ta);
                ta.select();
                var ok = false;
                try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
                document.body.removeChild(ta);
                if (ok) { resolve(); } else { reject(); }
            });
        }

        links.forEach(function (link) {
            var address = link.getAttribute('href').slice(7);
            var button = document.createElement('button');
            button.type = 'button';
            button.className = 'copy-mail';
            button.innerHTML = '<i class="bi bi-copy" aria-hidden="true"></i>';
            var feedback = document.createElement('span');
            feedback.setAttribute('role','status');
            feedback.className = 'mail-response';
            link.after(button,feedback);
            var timer;
            function label() {
                var caption = text('Copy email address');
                button.title = caption;
                button.setAttribute('aria-label',caption+' · '+address);
            }
            function notify(ok) {
                clearTimeout(timer);
                button.firstChild.className = ok ? 'bi bi-check2' : 'bi bi-exclamation-circle';
                feedback.textContent = text(ok ? 'Copied' : 'Select the address to copy it.');
                timer = setTimeout(function () {
                    feedback.textContent = '';
                    button.firstChild.className = 'bi bi-copy';
                },ok ? 1600 : 3200);
            }
            button.addEventListener('click', function () {
                copy(address).then(function () { notify(true); }, function () { notify(false); });
            });
            label();
            document.addEventListener('i18n:applied',label);
        });
    }

    function initHighlights() {
        let active;
        document.querySelectorAll('.video-card video').forEach(function (film) {
            film.addEventListener('play', function () {
                if (film.paused) return;
                if (active && active !== film) active.pause();
                active = film;
            });
        });
    }

    function init() {
        initHeaderPhoto();
        initReports();
        initSquad();
        initReferenceTables();
        initLightbox();
        initFilters();
        initActivityLoop();
        initHighlights();
        initToTop();
        initHashOffset();
        initCopyEmail();
        formatCopy();
        document.addEventListener('i18n:applied', formatCopy);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
