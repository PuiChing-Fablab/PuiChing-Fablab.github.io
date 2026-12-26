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
    // A single continuous position drives both the drag and the settling
    // motion. Wrap at the back of the arc, where the photos are invisible.
    const gallery = stage.querySelector('.honour-gallery');
    const count = items.length;
    const wrap = i => (i%count + count)%count;
    const distance = d => d - Math.round(d/count)*count;
    let position=0, goal=0, frame=0, velocity=0, last=0, drag=null;
    const entranceAnimations=[];
    const colours = items.map(item=>{
        const css = getComputedStyle(item.querySelector('.honour-result'));
        return ['--rank-accent','--rank-accent-2'].map(k=>css.getPropertyValue(k).trim());
    });
    const slides = items.map((item,i)=>{
        const slide=document.createElement('div');
        slide.className='honour-slide';
        slide.dataset.slide=i;
        slide.setAttribute('aria-hidden','true');
        const img=new Image();
        img.alt='';
        img.draggable=false;
        img.decoding='async';
        img.addEventListener('load',()=>{
            if (img.naturalWidth >= img.naturalHeight) return;
            slide.classList.add('is-portrait');
            const backdrop=img.cloneNode();
            backdrop.className='honour-backdrop';
            slide.append(backdrop);
        },{once:true});
        img.src=item.querySelector('.honour-photo').src;
        const reflection=img.cloneNode();
        reflection.className='honour-reflection';
        slide.append(img,reflection);
        gallery.append(slide);
        return slide;
    });
    // Project a tilted disc of stars around the photos. Keep the centre
    // clear of dust, including while two photographs trade places.
    function createGalaxy() {
        if (!window.IntersectionObserver || !window.ResizeObserver) return ()=>{};
        const sky=document.createElement('canvas');
        const ctx=sky.getContext('2d');
        if (!ctx) return ()=>{};
        sky.className='honour-galaxy';
        sky.setAttribute('aria-hidden','true');
        gallery.prepend(sky);
        const stars=Array.from({length:2350},(_,i)=>{
            const a=Math.random()*Math.PI*2;
            const scatter=(Math.random()+Math.random()-1);
            const radius=i%5===0 ? .12+.53*Math.random() : .49+scatter*.066;
            return {a,radius,arm:i%3-1,phase:i*2.4,depth:Math.random(),size:Math.random()**5};
        });
        // Reuse a small, feathered light sprite instead of blurring every particle.
        function glow(colour) {
            const c=document.createElement('canvas'), g=c.getContext('2d');
            c.width=c.height=56;
            const gradient=g.createRadialGradient(28,28,0,28,28,28);
            gradient.addColorStop(0,colour);
            gradient.addColorStop(.25,colour+'94');
            gradient.addColorStop(1,colour+'00');
            g.fillStyle=gradient;
            g.fillRect(0,0,56,56);
            return c;
        }
        let sprites=[], palette=[], width=0, height=0, visible=false;
        let raf=0, lastTime=0, clock=0, pulse=0, direction=1, turn=0;
        function render() {
            if (!width || !height || !sprites.length) return;
            ctx.clearRect(0,0,width,height);
            ctx.globalCompositeOperation='lighter';
            const size=Math.min(1.18,Math.max(.64,width/1150));
            const margin=width<600 ? .30 : .245;
            const bright=Math.sin(pulse*Math.PI);
            const angle=clock*.13+turn+look*.085;
            const total=width<560 ? 1100 : stars.length;
            for (let i=0;i<total;i++) {
                const p=stars[i], a=p.a+angle*(1.3-p.radius)+p.arm*.22;
                const sin=Math.sin(a), cos=Math.cos(a);
                const r=p.radius+.026*p.arm*Math.cos(a*3+clock*.15)-bright*.097*p.depth;
                const x=r*cos;
                const y=r*.86*sin-.245*x+.081*Math.sin(2*a+p.arm*.45+angle)+.086*(p.depth-.5);
                const edge=Math.max(Math.abs(x)-margin, Math.abs(y)-.334);
                if (edge<=0 || Math.abs(x)>.52 || Math.abs(y)>.54) continue;
                const fade=Math.min(1,edge*12)*(1-Math.max(0,(Math.abs(y)-.42)*8));
                const px=(x+.5)*width, py=(y+.47)*height;
                const tint=(p.arm===0 ? x<0 : sin<0) ? 0 : 1;
                const power=(.52+.43*Math.sin(p.phase+clock*1.6))*(.6+.4*p.depth);
                if (i%7===0) {
                    const fog=height*(.052+.14*p.depth);
                    ctx.globalAlpha=fade*(.075+bright*.08);
                    ctx.drawImage(sprites[tint],px-fog,py-fog*.56,2*fog,fog*1.12);
                }
                const dot=(.7+1.65*p.size)*size;
                ctx.globalAlpha=fade*Math.min(1,.25+power+bright*.4);
                ctx.fillStyle=i%4===0 ? palette[tint] : '#f4faff';
                if (bright>.03 && i%4===0) {
                    ctx.strokeStyle=palette[tint];
                    ctx.lineWidth=dot*.68;
                    ctx.beginPath();
                    ctx.moveTo(px,py);
                    ctx.lineTo(px+sin*bright*width*.019*direction,py-cos*bright*height*.023*direction);
                    ctx.stroke();
                } else ctx.fillRect(px,py,dot,dot);
                if (p.size>.74) {
                    const flare=dot*(2.4+power*3);
                    ctx.drawImage(sprites[tint],px-flare,py-flare,2*flare,2*flare);
                    if (power>.62) {
                        ctx.fillStyle='#fff';
                        ctx.fillRect(px-flare*.48,py,flare,.9);
                        ctx.fillRect(px,py-flare*.48,.9,flare);
                    }
                }
            }
            ctx.globalAlpha=1;
        }
        function step(now) {
            raf=requestAnimationFrame(step);
            const elapsed=now-lastTime;
            if (elapsed < (pulse>0 ? 22 : 39)) return;
            const dt=Math.min(.06,elapsed/1000);
            lastTime=now;
            clock+=dt;
            turn+=direction*Math.sin(pulse*Math.PI)*dt*1.45;
            pulse=Math.max(0,pulse-dt);
            render();
        }
        function sync() {
            cancelAnimationFrame(raf);
            if (expanded || !visible || document.hidden || !width) return;
            if (reducedMotion) { pulse=0; render(); return; }
            lastTime=performance.now();
            raf=requestAnimationFrame(step);
        }
        new ResizeObserver(()=>{
            width=gallery.clientWidth;
            height=gallery.clientHeight;
            if (!width || !height) return;
            const pixelRatio=Math.min(devicePixelRatio,1.5,Math.sqrt(850000/(width*height)));
            sky.width=Math.round(width*pixelRatio);
            sky.height=Math.round(height*pixelRatio);
            ctx.setTransform(sky.width/width,0,0,sky.height/height,0,0);
            sync();
        }).observe(gallery);
        new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();}).observe(gallery);
        document.addEventListener('visibilitychange',sync);
        return delta=>{
            if (palette!==colours[index]) {
                palette=colours[index];
                sprites=palette.map(glow);
            }
            if (delta && !reducedMotion) { direction=Math.sign(delta); pulse=1; }
            sync();
        };
    }
    const updateGalaxy=createGalaxy();

    function draw() {
        for (let i=0;i<count;i++) {
            const slide=slides[i], delta=distance(i-position), d=Math.abs(delta);
            slide.hidden=d>=2.8;
            if (slide.hidden) continue;
            const side=Math.sign(delta);
            const x=side*(1-Math.exp(-1.22*d))*.51;
            const depth=1-Math.exp(-1.7*d*d);
            const scale=1-.22*depth-.073*d;
            const rotation=side*(52*depth+3*d);
            const y=depth*3+d*1.4;
            slide.style.zIndex=String(300-Math.round(d*100));
            slide.style.transform='translate3d('+(x*100)+'%,'+y+'%,0) scale('+scale+')';
            slide.style.setProperty('--turn',rotation.toFixed(2)+'deg');
            slide.style.setProperty('--depth',depth.toFixed(3));
            slide.style.opacity=String(Math.min(1,(2.8-d)*1.75)*(1-.16*depth-.09*d));
            slide.classList.toggle('is-front',d<.5);
        }
    }
    function tick(now) {
        frame=0;
        const dt=last?Math.min(64,now-last):16;
        last=now;
        const gap=goal-position;
        if (reducedMotion || document.hidden || Math.abs(gap)<.001 && Math.abs(velocity)<.02) {
            position=goal;
            velocity=last=0;
        } else {
            const damping=Math.exp(-dt*.016);
            const v=16*gap-velocity;
            position=goal-(gap+v*dt/1000)*damping;
            velocity=(velocity+v*dt*.016)*damping;
            frame=requestAnimationFrame(tick);
        }
        draw();
    }
    function settle() {
        cancelAnimationFrame(frame);
        frame=last=0;
        if (expanded) return;
        if (reducedMotion || document.hidden || Math.abs(position-goal)<.001) {
            position=goal;
            velocity=0;
            draw();
        } else frame=requestAnimationFrame(tick);
    }
    // Reveal the depth of the gallery once, when it actually comes into view.
    if (window.IntersectionObserver && !reducedMotion) {
        const entrance=new IntersectionObserver(([entry])=>{
            if (!entry.isIntersecting) return;
            entrance.disconnect();
            if (reducedMotion || drag || frame) return;
            for (const slide of slides) {
                if (slide.hidden) continue;
                const d=Math.abs(distance(Number(slide.dataset.slide)-index));
                const entrance=slide.animate([
                    { transform:'translateY(4%) scale(.74)',opacity:0 },
                    { transform:slide.style.transform,opacity:slide.style.opacity }
                ], {duration:630, delay:d*72, easing:'cubic-bezier(.17,.79,.23,1)',fill:'backwards'});
                entranceAnimations.push(entrance);
            }
        }, {threshold:.25});
        entrance.observe(gallery);
    }
    function stopEntrance() {
        for (const animation of entranceAnimations.splice(0)) animation.cancel();
    }
    // Pointer parallax moves the near and far planes by different amounts.
    // Ease back to neutral on exit, and stop scheduling frames once at rest.
    let look=0, aim=0, camera=0, previous=0;
    function pan(now) {
        const dt=previous ? Math.min(64,now-previous) : 16;
        look+=(aim-look)*(1-Math.exp(-dt/108));
        if (Math.abs(aim-look)<.002) look=aim;
        gallery.style.setProperty('--look',look.toFixed(4));
        previous=look===aim ? 0 : now;
        camera=look===aim ? 0 : requestAnimationFrame(pan);
    }
    function centre() {
        aim=0;
        if (reducedMotion || expanded) {
            cancelAnimationFrame(camera);
            camera=previous=look=0;
            gallery.style.removeProperty('--look');
        } else if (look && !camera) camera=requestAnimationFrame(pan);
    }
    gallery.addEventListener('pointerleave',centre);
    gallery.addEventListener('pointerdown',e=>{
        if (!e.isPrimary || e.button!==0) return;
        stopEntrance();
        centre();
        cancelAnimationFrame(frame);
        frame=last=velocity=0;
        drag={id:e.pointerId,x:e.clientX,start:position,slide:e.target.closest('.honour-slide')};
        gallery.setPointerCapture(e.pointerId);
    });
    gallery.addEventListener('pointermove',e=>{
        if (!drag && !reducedMotion && e.pointerType==='mouse') {
            const rect=gallery.getBoundingClientRect();
            aim=(e.clientX-rect.left)*2/rect.width-1;
            if (!camera) camera=requestAnimationFrame(pan);
            return;
        }
        if (drag?.id!==e.pointerId) return;
        position=drag.start+(drag.x-e.clientX)/Math.max(110,gallery.clientWidth*.24);
        draw();
    });
    gallery.addEventListener('pointerup',e=>{
        if (drag?.id!==e.pointerId) return;
        const dx=drag.x-e.clientX;
        let next=index;
        if (Math.abs(dx)<6) {
            if (drag.slide) next=Number(drag.slide.dataset.slide);
        } else if (Math.abs(dx)>Math.min(48,gallery.clientWidth*.1)) {
            next=Math.round(position);
            if (next===Math.round(drag.start)) next+=Math.sign(dx);
        }
        drag=null;
        select(next);
    });
    gallery.addEventListener('lostpointercapture',()=>{
        if (drag) { drag=null; settle(); }
    });
    reduce.addEventListener('change',event=>{
        reducedMotion=event.matches;
        updateGalaxy(0);
        stopEntrance();
        centre();
        settle();
    });
    const buttons=items.map((item,i)=>{
        const button=document.createElement('button');
        button.type='button';
        button.setAttribute('aria-controls',item.id);
        strip.append(button);
        button.addEventListener('click',()=>select(i));
        return button;
    });
    function labels() {
        items.forEach((item,i)=>{
            const title = item.querySelector('.honour-event').textContent;
            const results = Array.from(item.querySelectorAll('.honour-rank'),node=>node.textContent);
            buttons[i].textContent = item.querySelector('.honour-short').textContent;
            buttons[i].setAttribute('aria-label', title+' — '+results.join(', '));
            buttons[i].title = title;
        });
    }
    function select(i,all=false) {
        stopEntrance();
        const delta=distance(i-index);
        index=wrap(i);
        goal=position+distance(index-position);
        expanded = all;
        centre();
        stage.classList.toggle('is-interactive',!all);
        arrows.hidden = strip.hidden = gallery.hidden = all;
        mode.setAttribute('aria-expanded',String(all));
        mode.querySelectorAll('span').forEach((label,n)=>label.hidden=all? n===0 : n===1);
        mode.firstElementChild.className = all ? 'bi bi-box' : 'bi bi-list-ul';
        items.forEach((item,j)=>{
            item.hidden = !all && j!==index;
            buttons[j].setAttribute('aria-pressed',String(index===j));
            buttons[j].tabIndex = index===j ? 0 : -1;
        });
        controls.querySelector('.honour-count').textContent = number(index+1)+' / '+number(items.length);
        settle();
        updateGalaxy(delta);
        if (all) return;
        const selected = buttons[index];
        stage.style.setProperty('--selection',colours[index][0]);
        stage.style.setProperty('--second',colours[index][1]);
        strip.scrollTo({left:selected.offsetLeft-(strip.clientWidth-selected.offsetWidth)/2,
            behavior:reducedMotion?'instant':'smooth'});
    }
    function followLink() {
        const target = document.getElementById(location.hash.slice(1));
        const i = items.findIndex(item=>item.contains(target));
        if (i<0) return;
        position=i;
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
