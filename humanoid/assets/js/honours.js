// The gallery and the complete record share one set of translated results.
(function () {
    'use strict';
    const section = document.getElementById('honours');
    if (!section) return;
    const stage = section.querySelector('.honour-stage');
    const items = Array.from(stage.querySelectorAll('.honour-group'));
    if (!items.length) return;
    const controls = section.querySelector('.honour-controls');
    const arrows = controls.querySelector('.honour-arrows');
    const mode = controls.querySelector('.honour-mode');
    const strip = stage.querySelector('.honour-strip');
    const records = stage.querySelector('.honour-records');
    const number = n => String(n).padStart(2,'0');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    let index = 0, expanded = false;
    const buttons = items.map((item,i) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute('aria-controls',item.id);
        const img = new Image();
        img.src = item.querySelector('.honour-photo').src;
        img.alt = '';
        img.loading = 'lazy';
        button.append(img,document.createElement('span'));
        strip.append(button);
        button.addEventListener('click',()=>select(i));
        return button;
    });
    function labels() {
        items.forEach((item,i)=>{
            const title = item.querySelector('.honour-event').textContent;
            const ranks = Array.from(item.querySelectorAll('.honour-rank'),node=>node.textContent);
            buttons[i].lastChild.textContent = item.querySelector('.honour-short').textContent;
            buttons[i].setAttribute('aria-label', title+' — '+ranks.join(', '));
            buttons[i].title = title;
        });
    }
    function select(i,all=false) {
        const next = (i+items.length)%items.length;
        stage.classList.toggle('from-left',i<index);
        index = next;
        expanded = all;
        stage.classList.toggle('is-interactive',!all);
        arrows.hidden = strip.hidden = all;
        mode.setAttribute('aria-expanded',String(all));
        mode.querySelectorAll('span').forEach((label,n)=>label.hidden=all? n===0 : n===1);
        mode.firstElementChild.className = all ? 'bi bi-images' : 'bi bi-list-ul';
        items.forEach((item,j)=>{
            item.hidden = !all && j!==index;
            buttons[j].setAttribute('aria-pressed',String(index===j));
            buttons[j].tabIndex = index===j ? 0 : -1;
        });
        controls.querySelector('.honour-count').textContent = number(index+1)+' / '+number(items.length);
        if (all) return;
        const selected = buttons[index];
        const colour = getComputedStyle(items[index].querySelector('.honour-result')).getPropertyValue('--rank-accent');
        stage.style.setProperty('--selection',colour);
        strip.scrollTo({left:selected.offsetLeft-(strip.clientWidth-selected.offsetWidth)/2,
            behavior:reduce.matches?'instant':'smooth'});
    }
    function followLink() {
        const target = document.getElementById(location.hash.slice(1));
        const i = items.findIndex(item=>item.contains(target));
        if (i<0) return;
        select(i);
        target.scrollIntoView({block:'nearest',behavior:'instant'});
    }
    mode.addEventListener('click',()=>select(index,!expanded));
    controls.querySelectorAll('[data-step]').forEach(b=>b.addEventListener('click',()=>select(index+Number(b.dataset.step))));
    section.addEventListener('keydown',e=>{
        if (expanded || e.altKey || e.ctrlKey || e.metaKey) return;
        const dest={ArrowLeft:index-1,ArrowRight:index+1,Home:0,End:items.length-1};
        if (!Object.hasOwn(dest,e.key)) return;
        e.preventDefault();
        select(dest[e.key]);
        if (strip.contains(e.target)) buttons[index].focus({preventScroll:true});
    });
    let drag;
    records.addEventListener('pointerdown',e=>{
        if (expanded || !e.isPrimary || e.button!==0 || !e.target.closest('.honour-scene')) return;
        records.setPointerCapture(e.pointerId);
        drag = {id:e.pointerId,x:e.clientX,y:e.clientY};
    });
    records.addEventListener('pointerup',e=>{
        if (!drag || drag.id!==e.pointerId) return;
        const dx = e.clientX-drag.x;
        if (Math.abs(dx)>Math.max(32,Math.abs(e.clientY-drag.y))) select(index-Math.sign(dx));
        drag=null;
    });
    records.addEventListener('lostpointercapture',()=>{drag=null;});
    document.addEventListener('i18n:applied',labels);
    window.addEventListener('hashchange',followLink);
    controls.hidden=false;
    labels();
    select(0);
    if (location.hash) followLink();
})();
