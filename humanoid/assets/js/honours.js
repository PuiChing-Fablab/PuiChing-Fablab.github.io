/* A nine-sided projection driven by the same competition records as the print view. */
(function () {
    'use strict';
    const stage = document.querySelector('.honour-stage');
    if (!stage) return;
    const items = Array.from(stage.querySelectorAll('.honour-group'));
    const model = stage.querySelector('.honour-model');
    const canvas = model.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx || !items.length || !window.IntersectionObserver) return;

    const display = stage.querySelector('.honour-display');
    const strip = stage.querySelector('.honour-strip');
    const counter = stage.querySelector('.honour-count');
    const mode = stage.querySelector('.honour-mode');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const tau = 2 * Math.PI, step = tau / items.length;
    const number = n => String(n).padStart(2, '0');
    const wrap = n => (n % items.length + items.length) % items.length;
    const buttons = items.map((item, i) => {
        const button = document.createElement('button');
        button.type = 'button';
        const image = document.createElement('img');
        image.alt = '';
        image.src = item.querySelector('.honour-photo').src;
        image.loading = 'lazy';
        button.append(image);
        button.setAttribute('aria-controls', item.id);
        button.addEventListener('click', () => select(i));
        strip.append(button);
        return button;
    });
    const colours = items.map(item => {
        const style = getComputedStyle(item.querySelector('.honour-result'));
        return ['--rank-accent', '--rank-accent-2'].map(name => style.getPropertyValue(name).trim());
    });
    let index = 0, angle = 0, goal = 0, elapsed = 0, down = null, nodes = [];
    let visible = false, expanded = false, frame = 0, last = 0;
    function labels() {
        items.forEach((item, i) => {
            const title = item.querySelector('.honour-event').textContent;
            const results = Array.from(item.querySelectorAll('.honour-rank'), r => r.textContent);
            buttons[i].title = title;
            buttons[i].setAttribute('aria-label', title + ' — ' + results.join(', '));
        });
        draw();
    }
    function show() {
        stage.classList.toggle('is-interactive', !expanded);
        display.hidden = expanded;
        mode.setAttribute('aria-expanded', String(expanded));
        const names = mode.querySelectorAll('span');
        names[0].hidden = expanded;
        names[1].hidden = !expanded;
        mode.querySelector('i').className = expanded ? 'bi bi-box' : 'bi bi-list-ul';
        items.forEach((item, i) => {
            item.hidden = !expanded && i !== index;
            buttons[i].setAttribute('aria-pressed', String(!expanded && i === index));
        });
        counter.textContent = number(index + 1) + ' / ' + number(items.length);
        stage.style.setProperty('--selection', colours[index][0]);
        const active = buttons[index];
        strip.scrollLeft = active.offsetLeft - buttons[0].offsetLeft - (strip.clientWidth - active.offsetWidth) / 2;
        sync();
    }
    function select(i) {
        index = wrap(i);
        const delta = index * step - angle;
        goal = angle + Math.atan2(Math.sin(delta), Math.cos(delta));
        expanded = false;
        show();
    }
    function followLink() {
        const target = document.getElementById(location.hash.slice(1));
        const i = items.findIndex(item => item.contains(target));
        if (i !== -1) {
            select(i);
            if (location.hash && visible) target.scrollIntoView({block: 'nearest'});
        }
    }
    function keys(e) {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
        e.preventDefault();
        select(e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : index + (e.key === 'ArrowLeft' ? -1 : 1));
        if (strip.contains(e.target)) buttons[index].focus({preventScroll:true});
    }
    mode.addEventListener('click', () => { expanded = !expanded; show(); });
    display.querySelectorAll('[data-step]').forEach(b => b.addEventListener('click', () => select(index + Number(b.dataset.step))));
    model.addEventListener('keydown', keys);
    strip.addEventListener('keydown', keys);
    model.addEventListener('pointerdown', e => {
        if (!e.isPrimary || e.button !== 0) return;
        model.setPointerCapture(e.pointerId);
        down = {x:e.clientX, angle:angle, width:model.clientWidth, id:e.pointerId};
    });
    model.addEventListener('pointermove', e => {
        if (!down || e.pointerId !== down.id) return;
        angle = down.angle + (down.x - e.clientX) * step * 4 / down.width;
        draw();
    });
    model.addEventListener('pointerup', e => {
        if (!down || down.id !== e.pointerId) return;
        let next = Math.round(angle / step);
        if (Math.abs(e.clientX - down.x) < 6) {
            const box = canvas.getBoundingClientRect();
            const hit = nodes.find(n => n.z >= -.6 && Math.hypot(n.x - (e.clientX-box.left)*600/box.width,
                n.y - (e.clientY-box.top)*470/box.height) < 28);
            next = hit ? hit.i : index;
        }
        down = null;
        select(next);
    });
    model.addEventListener('lostpointercapture', () => { if (down) { down = null; select(index); } });

    // The camera looks down at the base. Draw distant facets before the near ones.
    function draw() {
        if (!visible || expanded || document.hidden) return;
        const [accent, edge] = colours[index];
        ctx.setTransform(canvas.width/600, 0, 0, canvas.height/470, 0, 0);
        ctx.clearRect(0,0,600,470);
        const drift = reduce.matches || down ? 0 : Math.sin(elapsed * .63) * .105;
        const spin = angle + drift;
        const lift = reduce.matches ? 0 : Math.cos(elapsed * 1.12) * 6;
        function project(a, r, y) {
            const z = Math.cos(a) * r;
            const k = 1050 / (1050 - z);
            return {x:300 + Math.sin(a)*r*k, y:230+(y+z*.29)*k, z};
        }
        function path(points, colour, weight = 1, fill) {
            ctx.beginPath();
            for (const p of points) ctx.lineTo(p.x, p.y);
            if (fill) { ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }
            ctx.lineWidth = weight; ctx.strokeStyle = colour; ctx.stroke();
        }
        function dot(p, r, colour) {
            ctx.beginPath(); ctx.arc(p.x,p.y,r,0,tau); ctx.fillStyle = colour; ctx.fill();
        }
        function glow(p, r, colour) {
            const g = ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
            g.addColorStop(0,colour); g.addColorStop(1,'transparent');
            dot(p,r,g);
        }
        const top = project(0,0,-191+lift);
        const ring = (scale, y) => items.map((_,i) => project((i-.5)*step-spin, 218*scale, y+lift));
        const rim = ring(1,77);
        const floor = ring(1,106);
        glow({x:300,y:268},245,accent+'22');
        // Broken concentric guides show the turn angle and the selected sector.
        for (let j=0; j<90; j++) {
            const a = j*tau/90-spin;
            path([project(a,265,103),project(a,j%10===0?282:270,103)], j%10===0 ? accent : '#9ac3ff75', 1.45);
        }
        const faces = items.map((_,i) => ({i, j:wrap(i+1), z:Math.cos(i*step-spin)})).sort((a,b)=>a.z-b.z);
        for (const {i,j,z} of faces) {
            const a = rim[i], b = rim[j], selected = i === index;
            const colour = selected ? accent : colours[i][0];
            const glass = ctx.createLinearGradient(top.x,top.y,a.x,a.y);
            glass.addColorStop(0,colour+'95');
            glass.addColorStop(.27,selected ? edge+'82' : '#274f8d50');
            glass.addColorStop(.75,z<0 ? '#12253d26' : '#0c2247bb');
            glass.addColorStop(1,selected ? accent+'c0' : colour+'5a');
            path([top,a,b],selected ? accent+'cd' : colour+'73',selected ? 1.75 : 1,glass);
            path([a,b,floor[j],floor[i]],colour+'8a',1,selected ? colour+'55' : '#122f4db5');
            for (let q=1;q<=7;q++) {
                const t = q/8;
                const fromTop = p => ({x:300+(p.x-300)*t, y:top.y+(p.y-top.y)*t});
                path([fromTop(a),fromTop(b)],colour+(selected ? '66' : '30'));
            }
            path([a,b],selected ? '#ecffff' : colour,selected ? 3 : 1.2);
        }
        const pulse = reduce.matches ? .23 : .5-.48*Math.cos(elapsed*1.5);
        const band = ring(pulse,-191 + pulse*268);
        path([...band,band[0]],accent+'a0',1.7);
        glow(top,39,accent+'a0'); dot(top,4,'#f5ffff');
        nodes = faces.reverse().map(({i,z}) => {
            const p = project(i*step-spin,244,104);
            const active = i===index;
            if (active) glow(p,36,accent+'69');
            ctx.font = (active?'700 21px':'600 16px')+' "Space Grotesk", sans-serif';
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillStyle = active ? '#fff' : z<0 ? '#afbfd4' : colours[i][0];
            if (z >= -.6) ctx.fillText(number(i+1),p.x,p.y);
            return {...p,i};
        });
        // Keep the current result facing the viewer at every angle.
        const rank = items[index].querySelector('.honour-rank').textContent;
        ctx.font = '700 60px "Space Grotesk","HRG Serif TC",serif';
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.shadowColor = '#020817'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 3;
        const size = Math.min(60, 365*60 / ctx.measureText(rank).width);
        ctx.font = '700 '+size+'px "Space Grotesk","HRG Serif TC",serif';
        ctx.fillText(rank,300,231+lift);
        ctx.shadowBlur = ctx.shadowOffsetY = 0;
    }
    function tick(now) {
        frame = 0;
        if (!visible || expanded || document.hidden || reduce.matches) return;
        const dt = last ? Math.min(now-last,80) : 40;
        if (dt >= (Math.abs(goal-angle)>.001 ? 16 : 40)) {
            last = now;
            elapsed += dt/1000;
            if (!down) angle += (goal-angle)*(1-Math.exp(-dt/127));
            draw();
        }
        frame = requestAnimationFrame(tick);
    }
    function sync() {
        cancelAnimationFrame(frame);
        last = frame = 0;
        if (!visible || expanded || document.hidden) {
            canvas.width = canvas.height = 1;
            return;
        }
        const pixels = Math.min(920, Math.round(model.clientWidth * (devicePixelRatio || 1)));
        if (pixels !== canvas.width) { canvas.width = pixels; canvas.height = Math.round(pixels*470/600); }
        if (reduce.matches) angle = goal;
        else frame = requestAnimationFrame(tick);
        draw();
    }
    stage.querySelector('.honour-picker').hidden = false;
    labels();
    show();
    followLink();
    new IntersectionObserver(entries => { visible = entries[0].isIntersecting; sync(); }).observe(model);
    new ResizeObserver(sync).observe(model);
    reduce.addEventListener('change',sync);
    document.addEventListener('visibilitychange',sync);
    document.addEventListener('i18n:applied',labels);
    window.addEventListener('hashchange',followLink);
})();
