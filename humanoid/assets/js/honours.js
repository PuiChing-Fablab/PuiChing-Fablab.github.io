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
    const number = n => String(n).padStart(2,'0');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    let reducedMotion = reduce.matches;
    let index = 0, expanded = false;
    // Each sector is bound to one article. The same angle drives the glass
    // tiers, the photograph on the plinth and the hit areas on its faces.
    const model=stage.querySelector('.honour-model');
    const canvas=model.querySelector('canvas');
    const ctx=canvas.getContext('2d');
    if (!ctx || !window.IntersectionObserver || !window.ResizeObserver) return;
    const tau=2*Math.PI, step=tau/items.length;
    const wrap=i=>(i%items.length+items.length)%items.length;
    const colours=items.map(item=>{
        const css=getComputedStyle(item.querySelector('.honour-result'));
        return ['--rank-accent','--rank-accent-2'].map(k=>css.getPropertyValue(k).trim());
    });
    let angle=0, goal=0, frame=0, last=0, time=0, visible=false, drag=null, faces=[];
    const ranks=[];
    function draw() {
        if (!visible || expanded || document.hidden || !canvas.width) return;
        const nearest=drag ? wrap(Math.round(angle/step)) : index;
        const [accent,edge]=colours[nearest];
        const idle=reducedMotion || drag ? 0 : Math.sin(time*.91)*.075;
        const spin=angle+idle;
        const lift=reducedMotion ? 0 : Math.sin(time*1.58)*4;
        ctx.setTransform(canvas.width/640,0,0,canvas.height/536,0,0);
        ctx.clearRect(0,0,640,536);
        const project=(a,r,y)=>{
            const z=Math.cos(a)*r;
            const scale=1200/(1200-z);
            return [320+Math.sin(a)*r*scale,242+(y-242+z*.17)*scale];
        };
        const ring=(r,y)=>items.map((_,i)=>project((i-.5)*step-spin,r,y+lift));
        function path(vertices) {
            const p=new Path2D();
            for (const [x,y] of vertices) p.lineTo(x,y);
            p.closePath();
            return p;
        }
        function light(x,y,r,colour) {
            const halo=ctx.createRadialGradient(x,y,0,x,y,r);
            halo.addColorStop(0,colour);
            halo.addColorStop(1,colour.slice(0,7)+'00');
            ctx.fillStyle=halo;
            ctx.fillRect(x-r,y-r,2*r,2*r);
        }
        light(320,253,265,accent+'20');
        ctx.lineJoin='round';
        for(let i=0;i<90;i++) {
            const a=i*tau/90-spin;
            ctx.beginPath();
            ctx.moveTo(...project(a,284,398));
            ctx.lineTo(...project(a,i%10 ? 290 : 303,398));
            ctx.strokeStyle=i%10 ? '#839dca80' : accent;
            ctx.lineWidth=i%10 ? 1.15 : 3;
            ctx.stroke();
        }
        const sectors=items.map((_,i)=>({i,j:wrap(i+1),z:Math.cos(i*step-spin)})).sort((a,b)=>a.z-b.z);
        faces=[];
        const deck=ring(267,282), floor=ring(267,387), base=ring(267,399);
        for (const {i,j,z} of sectors) {
            if (z<.18) continue;
            const tile=path([deck[i],deck[j],floor[j],floor[i]]);
            const tint=colours[i][0];
            faces.push({tile,i});
            ctx.fillStyle='#101d30';
            ctx.fill(tile);
            const img=buttons[i].firstChild;
            if (img.naturalWidth && img.complete) {
                // Affine projection along one facet, clipped to its perspective edges.
                ctx.save();
                ctx.clip(tile);
                const dx=deck[j][0]-deck[i][0], dy=deck[j][1]-deck[i][1];
                const h=Math.max(floor[i][1]-deck[i][1],floor[j][1]-deck[j][1]);
                ctx.transform(dx/180,dy/180,0,h/111,...deck[i]);
                ctx.globalAlpha=.42+.58*z;
                const scale=Math.max(180/img.naturalWidth,111/img.naturalHeight);
                const w=scale*img.naturalWidth, hImg=scale*img.naturalHeight;
                ctx.drawImage(img,(180-w)/2,(111-hImg)/2,w,hImg);
                ctx.restore();
            }
            ctx.strokeStyle=i===nearest?accent:'#264067';
            ctx.lineWidth=i===nearest?2.8:1.3;
            ctx.stroke(tile);
            ctx.fillStyle=tint+(i===nearest?'ac':'48');
            ctx.fill(path([floor[i],floor[j],base[j],base[i]]));
        }
        // Assemble the pyramid from separated, bevelled tiers. Distant facets
        // are painted first so the front edge stays crisp as the tower turns.
        for(const [r1,r2,y1,y2] of [[222,260,219,258],[141,211,138,205],[78,131,78,125],[0,68,16,66]]) {
            const top=ring(r1,y1), bottom=ring(r2,y2), bevel=ring(r2,y2+7);
            ctx.fillStyle='#0c213a';
            ctx.fill(path(top));
            ctx.strokeStyle=accent+'8a';
            ctx.lineWidth=1;
            ctx.stroke(path(top));
            for(const {i,j,z} of sectors) {
                const tint=i===nearest ? accent : (i%2 ? '#8b98fc' : '#56bcf2');
                const face=path([top[i],top[j],bottom[j],bottom[i]]);
                const glass=ctx.createLinearGradient(...top[i],...bottom[j]);
                glass.addColorStop(0,i===nearest ? accent+'b0' : tint+'60');
                glass.addColorStop(.45,i===nearest ? '#124566cf' : '#101c3bf0');
                glass.addColorStop(1,i===nearest ? edge+'99' : tint+'48');
                ctx.fillStyle=glass;
                ctx.fill(face);
                ctx.lineWidth=i===nearest?1.6:1;
                ctx.strokeStyle=i===nearest?'#e1ffff':tint+'89';
                ctx.stroke(face);
                if(z<0) continue;
                const lip=path([bottom[i],bottom[j],bevel[j],bevel[i]]);
                ctx.fillStyle=tint+(i===nearest?'cd':'60');
                ctx.fill(lip);
                ctx.beginPath();
                ctx.moveTo(...bottom[i]); ctx.lineTo(...bottom[j]);
                ctx.strokeStyle=i===nearest?'white':tint;
                ctx.lineWidth=i===nearest?2.6:1.3;
                ctx.stroke();
                faces.push({tile:face,i});
            }
        }
        light(320,16+lift,33,accent+'ba');
        light(320,16+lift,7,'#ffffff');
        const label=ranks[nearest];
        const y=184+lift;
        const ink=ctx.createLinearGradient(145,y,495,y);
        ink.addColorStop(0,accent); ink.addColorStop(.48,'white'); ink.addColorStop(1,edge);
        ctx.textAlign='center';
        ctx.textBaseline='middle';
        ctx.font='700 62px "Space Grotesk","HRG Serif TC",serif';
        const size=Math.min(62,365*62/ctx.measureText(label).width);
        ctx.font='700 '+size+'px "Space Grotesk","HRG Serif TC",serif';
        ctx.lineWidth=8;
        ctx.strokeStyle='#071427ee';
        ctx.strokeText(label,320,y);
        ctx.fillStyle=ink;
        ctx.fillText(label,320,y);
        ctx.font='700 24px "Space Grotesk","HRG Serif TC",sans-serif';
        ctx.fillStyle='#e8fbff';
        const title=buttons[nearest].lastChild.textContent;
        ctx.lineWidth=6;
        ctx.strokeText(title,320,y+72,190);
        ctx.fillText(title,320,y+72,190);
    }
    function tick(now) {
        frame=0;
        if (!visible || expanded || document.hidden || reducedMotion || drag) return;
        const dt=last ? Math.min(75,now-last) : 40;
        if (dt >= (Math.abs(goal-angle)>.001?16:42)) {
            last=now;
            time+=dt/1000;
            angle+=(goal-angle)*(1-Math.exp(-dt/120));
            draw();
        }
        frame=requestAnimationFrame(tick);
    }
    function sync() {
        cancelAnimationFrame(frame);
        last=frame=0;
        if (reducedMotion) angle=goal;
        if (!visible || expanded || document.hidden) return;
        const w=Math.min(1040,Math.round(model.clientWidth*Math.min(2,devicePixelRatio)));
        if (w!==canvas.width) { canvas.width=w; canvas.height=Math.round(w*536/640); }
        draw();
        if (!reducedMotion && !drag) frame=requestAnimationFrame(tick);
    }
    model.addEventListener('pointerdown',e=>{
        if (!e.isPrimary || e.button!==0) return;
        model.setPointerCapture(e.pointerId);
        drag={id:e.pointerId,x:e.clientX,angle};
        sync();
    });
    model.addEventListener('pointermove',e=>{
        if (drag?.id!==e.pointerId) return;
        angle=drag.angle+(drag.x-e.clientX)*step*3.5/model.clientWidth;
        draw();
    });
    model.addEventListener('pointerup',e=>{
        if (drag?.id!==e.pointerId) return;
        let next=Math.round(angle/step);
        if (Math.abs(e.clientX-drag.x)<6) {
            const box=canvas.getBoundingClientRect();
            const x=(e.clientX-box.left)*canvas.width/box.width;
            const y=(e.clientY-box.top)*canvas.height/box.height;
            const face=faces.findLast(({tile})=>ctx.isPointInPath(tile,x,y));
            next=face?.i ?? index;
        }
        drag=null;
        select(next);
    });
    model.addEventListener('lostpointercapture',()=>{ if(drag) {drag=null;sync();} });
    new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();}).observe(model);
    new ResizeObserver(sync).observe(model);
    document.addEventListener('visibilitychange',sync);
    reduce.addEventListener('change',event=>{
        reducedMotion=event.matches;
        sync();
    });
    document.fonts.ready.then(sync);
    const buttons = items.map((item,i) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute('aria-controls',item.id);
        const img = new Image();
        img.addEventListener('load',draw,{once:true});
        img.alt = '';
        img.loading = 'lazy';
        img.src = item.querySelector('.honour-photo').src;
        button.append(img,document.createElement('span'));
        strip.append(button);
        button.addEventListener('click',()=>select(i));
        return button;
    });
    function labels() {
        items.forEach((item,i)=>{
            const title = item.querySelector('.honour-event').textContent;
            const results = Array.from(item.querySelectorAll('.honour-rank'),node=>node.textContent);
            ranks[i]=results[0];
            buttons[i].lastChild.textContent = item.querySelector('.honour-short').textContent;
            buttons[i].setAttribute('aria-label', title+' — '+results.join(', '));
            buttons[i].title = title;
        });
        draw();
    }
    function select(i,all=false) {
        index=wrap(i);
        const delta=index*step-angle;
        goal=angle+Math.atan2(Math.sin(delta),Math.cos(delta));
        expanded = all;
        stage.classList.toggle('is-interactive',!all);
        arrows.hidden = strip.hidden = model.hidden = all;
        mode.setAttribute('aria-expanded',String(all));
        mode.querySelectorAll('span').forEach((label,n)=>label.hidden=all? n===0 : n===1);
        mode.firstElementChild.className = all ? 'bi bi-box' : 'bi bi-list-ul';
        items.forEach((item,j)=>{
            item.hidden = !all && j!==index;
            buttons[j].setAttribute('aria-pressed',String(index===j));
            buttons[j].tabIndex = index===j ? 0 : -1;
        });
        controls.querySelector('.honour-count').textContent = number(index+1)+' / '+number(items.length);
        sync();
        if (all) return;
        const selected = buttons[index];
        stage.style.setProperty('--selection',colours[index][0]);
        strip.scrollTo({left:selected.offsetLeft-(strip.clientWidth-selected.offsetWidth)/2,
            behavior:reducedMotion?'instant':'smooth'});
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
    document.addEventListener('i18n:applied',labels);
    window.addEventListener('hashchange',followLink);
    controls.hidden=false;
    labels();
    select(0);
    if (location.hash) followLink();
})();
