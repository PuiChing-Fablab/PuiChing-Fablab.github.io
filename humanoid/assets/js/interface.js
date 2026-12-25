/* Keep the sticky navigation and anchor offsets in sync with the current language. */
(function () {
    'use strict';

    var bar = document.querySelector('.top-bar');
    var nav = document.querySelector('.tab-nav');
    var list = document.querySelector('.tab-list');
    if (!bar || !nav || !list) return;

    var small = window.matchMedia('(max-width: 991.98px)');
    var menu = document.createElement('button');
    menu.type = 'button';
    menu.className = 'nav-toggle';
    menu.setAttribute('aria-controls', list.id);
    menu.innerHTML = '<i class="bi bi-list" aria-hidden="true"></i>';
    bar.querySelector('.lang-switch').after(menu);
    nav.classList.add('has-menu');

    function expand(open) {
        menu.setAttribute('aria-expanded', String(open));
        nav.classList.toggle('is-open', open);
        menu.firstChild.className = open ? 'bi bi-x-lg' : 'bi bi-list';
    }
    function measure() {
        var height = bar.getBoundingClientRect().height;
        var root = document.documentElement.style;
        root.setProperty('--header-height', height + 'px');
        root.setProperty('--anchor-top', (height + (small.matches ? 0 : nav.offsetHeight) + 16) + 'px');
    }
    function sync() {
        menu.setAttribute('aria-label', nav.getAttribute('aria-label'));
        expand(false);
        measure();
    }

    menu.addEventListener('click', function () { expand(!nav.classList.contains('is-open')); });
    function dismiss(e) {
        if (!menu.contains(e.target) && !nav.contains(e.target)) expand(false);
    }
    bar.querySelector('.lang-toggle').addEventListener('click', function () { expand(false); });
    document.addEventListener('click', dismiss);
    document.addEventListener('focusin', dismiss);
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && nav.classList.contains('is-open')) {
            expand(false);
            menu.focus();
        }
    });
    if ('ResizeObserver' in window) {
        var observer = new ResizeObserver(measure);
        observer.observe(bar);
        observer.observe(nav);
    }
    small.addEventListener('change', sync);
    window.addEventListener('pageshow', sync);
    document.addEventListener('i18n:applied', sync);
    sync();
})();
