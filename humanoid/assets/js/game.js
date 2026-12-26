/* Browser controls for the deterministic Code Kick pitch. */
(function () {
    'use strict';
    const {stages, commands, directions, start, planMoves, advance, stars} = window.CodeKick;
    const t = window.PCMSI18n.text;
    const get = id => document.getElementById(id);
    const program = get('program'), editor = program.parentElement;
    const store = 'pcms-hrg-kick-v1';
    let saved;
    try { saved = JSON.parse(localStorage.getItem(store)); } catch { /* Optional storage. */ }
    const best = stages.map((_,i) => [1,2,3].includes(saved?.[i]) ? saved[i] : 0);
    const drafts = stages.map(stage => stage.draft);
    const history = stages.map(() => []);
    let level = 0, state, plan, cursor, timer, running, won, line, message, tone;
    const button = (container,action) => {
        const node = document.createElement('button');
        node.type = 'button';
        node.addEventListener('click',action);
        get(container).append(node);
        return node;
    };
    const levels = stages.map((_,i) => button('levels', () => select(i)));
    const descriptions = [
        "Move forward one cell in the direction of the arrow.",
        "Move one cell to the robot’s left without turning.",
        "Move one cell to the robot’s right without turning.",
        "Turn left 90° in one second.",
        "Turn right 90° in one second.",
        "Pass straight ahead to a teammate. You control the receiver next.",
        "Shoot to the right from the centre row. Keep the lane clear.",
        "Repeat the indented line twice to move two cells.",
    ];
    let selectedCommand = 0;
    // Stacking the examples in one grid cell reserves room for the longest translation.
    const examples = commands.map(([source], i) => {
        const hint = document.createElement('div');
        const code = document.createElement('code');
        code.dir = 'ltr';
        code.textContent = source;
        hint.id = 'example-' + i;
        hint.append(code,document.createElement('div'));
        get('commandHelp').append(hint);
        return hint;
    });
    function explain(i) {
        selectedCommand = i;
        examples.forEach((hint,j)=>hint.classList.toggle('is-current',i===j));
        pads.forEach((node,j)=>node.classList.toggle('is-preview',i===j));
    }
    const pads = commands.map(([code,,icon],i) => {
        const node = button('commands', () => {
            explain(i);
            const value = [program.value.trimEnd(),code].filter(Boolean).join('\n');
            if (value.length > program.maxLength) return;
            edit(value);
            program.scrollTop = program.scrollHeight;
        });
        node.setAttribute('aria-describedby',examples[i].id);
        node.addEventListener('focus',()=>explain(i));
        node.addEventListener('pointerenter',()=>explain(i));
        node.innerHTML = '<i aria-hidden="true" class="bi bi-' + icon + '"></i><span></span>';
        return node;
    });
    const point = ([x,y]) => [360+68*x,270-68*y];
    const coords = ([x,y]) => '(' + x + ', ' + y + ')';
    const place = (id,[x,y]) => { get(id).style.transform = 'translate(' + x + 'px,' + y + 'px)'; };
    function draw(moving) {
        const [x,y] = point(state.bot);
        const pitch = get('pitch');
        pitch.classList.toggle('live',moving);
        pitch.classList.toggle('passing',!!state.flight && !state.goal);
        for (const key of ['bot','mate','extra']) {
            const id = key==='bot' ? 'player' : key;
            get(id).style.display = state[key] ? '' : 'none';
            if (!state[key]) continue;
            place(id,point(state[key]));
            if (key!=='bot') {
                get(id).querySelector('.facing').setAttribute('transform','rotate(' + (-state[key][2]*90) + ')');
            }
            const number = get(id).querySelector('.shirt');
            number.setAttribute('y',11);
            number.textContent = state.numbers[key];
        }
        // Rotate a quarter turn across the 0/3 boundary as well.
        const angle = -state.bot[2]*90;
        const arrow = get('direction');
        const previous = parseFloat(arrow.dataset.angle) || 0;
        const next = moving ? angle + 360*Math.round((previous-angle)/360) : angle;
        arrow.dataset.angle = next;
        arrow.style.transform = 'rotate(' + next + 'deg)';
        const [dx,dy] = [[1,0],[0,-1],[-1,0],[0,1]][state.bot[2]];
        const reach = Math.min(108, dx ? (dx>0 ? 690-x : x-30) : (dy>0 ? 522-y : y-18));
        const sight = get('sight'), lock = get('lock');
        for (const [axis,start,dir] of [['x',x,dx],['y',y,dy]]) {
            sight.setAttribute(axis+'1',start+dir*47);
            sight.setAttribute(axis+'2',start+dir*reach);
            lock.setAttribute('c'+axis,start+dir*reach);
        }
        get('aim').style.opacity = state.goal || reach < 52 ? '0' : '1';
        get('trail').setAttribute('d','M' + state.path.map(point).join(' L'));
        get('ball').classList.toggle('flying',!!state.flight);
        get('ball').querySelector('circle').style.display = state.held || state.goal ? 'none' : '';
        place('ball',state.goal ? [688,270] : state.held ? [x+19,y+16] : point(state.ball));
        get('position').textContent = '#' + state.numbers.bot + ' ' + coords(state.bot) + ' ' + '→↑←↓'[state.bot[2]];
    }
    function syncScroll() {
        get('numbers').scrollTop = program.scrollTop;
        editor.style.setProperty('--top','calc(.6rem + ' + (line-1) + ' * var(--line) - ' + program.scrollTop + 'px)');
    }
    function trace(n) {
        line = n;
        editor.classList.toggle('tracing',!!line);
        if (line) {
            const height = parseFloat(getComputedStyle(program).lineHeight);
            const y = (line-1)*height;
            if (y < program.scrollTop || y + 1.7*height > program.scrollTop + program.clientHeight) {
                program.scrollTop = Math.max(0,y-height);
            }
        }
        syncScroll();
    }
    function labels() {
        levels.forEach((node,i) => {
            const score = document.createElement('small');
            score.className = best[i] ? 'earned' : '';
            score.textContent = '★'.repeat(best[i]) + '☆'.repeat(3-best[i]);
            node.replaceChildren(String(i+1),score);
            node.setAttribute('aria-pressed',String(level===i));
            node.setAttribute('aria-label',(i+1) + ' · ' + t(stages[i].name) + ' · ' + best[i] + '/3');
        });
        pads.forEach((node,i) => {
            examples[i].lastChild.textContent = t(descriptions[i]);
            node.lastChild.textContent = t(commands[i][1]);
            node.setAttribute('aria-label',node.lastChild.textContent);
        });
        explain(selectedCommand);
        get('challenge').textContent = (level+1) + ' · ' + t(stages[level].name);
        get('objective').textContent = t(stages[level].task);
        get('tip').textContent = t(stages[level].hint);
        get('target').textContent = t('★★★ ≤ {n} lines',{n:stages[level].par});
        get('stars').textContent = '★ ' + best.reduce((a,b)=>a+b,0) + ' / ' + 3*stages.length;
        get('goalFx').dataset.win = t('Goal!');
        get('next').textContent = t(level===stages.length-1 ? 'Play again' : 'Next challenge');
        status();
    }
    function status() {
        const pending = loading || (state.goal && !won);
        get('goalFx').hidden = !won;
        get('next').hidden = !won;
        get('run').disabled = !!pending;
        get('run').lastElementChild.textContent = t(running ? 'Pause' : plan && !state.goal ? 'Resume' : 'Run');
        get('run').firstElementChild.className = running ? 'bi bi-pause-fill' : 'bi bi-play-fill';
        get('step').disabled = running || !!pending;
        get('undo').disabled = !history[level].length;
        get('clear').disabled = !program.value;
        editor.classList.toggle('problem',tone==='error');
        get('match').dataset.state = tone || (running ? 'running' : loading ? 'loading' : 'ready');
        get('match').classList.toggle('playback',cursor > 0);
        const progress = plan ? cursor / plan.steps.length : Number(cursor > 0);
        get('match').style.setProperty('--progress', won ? 1 : progress);
        get('feedback').dataset.tone = tone;
        const prefix = won ? '★'.repeat(stars(plan.count,stages[level].par)) + ' ' : line ? t('Line {n}',{n:line}) + ' · ' : '';
        get('feedback').textContent = prefix + t(message,{n:cursor});
        get('playDescription').textContent = t('K1 {robot} facing {dir}. Ball {ball}. Goal (5, 0). Defenders {red}.', {
            robot:coords(state.bot), dir:t(directions[state.bot[2]]), ball:coords(state.ball || state.bot), red:state.rivals.map(coords).join(' ')
        }) + [state.mate,state.extra].filter(Boolean).map(pos=>' ' + t('Teammate {mate}.',{mate:coords(pos)})).join('');
    }
    function reset() {
        clearTimeout(timer);
        stopPython();
        get('output').hidden = true;
        get('output').textContent = '';
        for (const node of [get('ballTrack'), ...get('impact').children]) {
            node.getAnimations().forEach(a=>a.cancel());
        }
        state = start(stages[level]);
        cursor = 0;
        running = won = false;
        plan = null;
        message = 'Ready. Run or try a single step.';
        tone = '';
        trace(0);
        draw(false);
        status();
    }
    function edit(value,record=true) {
        if (record && drafts[level]!==value) {
            history[level].push(drafts[level]);
            if (history[level].length>60) history[level].shift();
        }
        drafts[level] = value;
        if (program.value!==value) program.value = value;
        get('numbers').textContent = value.split('\n').map((_,i)=>i+1).join('\n');
        reset();
    }
    function select(i) {
        level = i;
        selectedCommand = [0,1,7,5,5][i] ?? 0;
        get('tips').open = false;
        get('defence').innerHTML = stages[i].rivals.map(pos =>
            '<use href="#android" color="#ff737a" transform="translate(' + point(pos).join(' ') + ')"/>').join('');
        edit(drafts[i],false);
        labels();
    }
    function finish() {
        running = false;
        won = true;
        best[level] = Math.max(best[level],stars(plan.count,stages[level].par));
        try { localStorage.setItem(store,JSON.stringify(best)); } catch { /* Play continues in memory. */ }
        tone = 'goal';
        message = 'Goal!';
        labels();
    }
    function ballAction(previous) {
        if (state.error || (!state.flight && (!state.held || previous.held)) ||
            matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const dest = state.goal ? [688,270] : point(state.bot);
        const impact = get('impact');
        const colour = state.goal ? '#ffdc72' : state.flight ? '#d1a5ff' : '#73fff1';
        place('impact',dest);
        impact.style.color = colour;
        // The rings meet the receiver on arrival, then sweep across the net on goal.
        Array.from(impact.children).forEach((ring,i)=>{
            ring.getAnimations().forEach(a=>a.cancel());
            ring.animate([
                { transform:'scale(.6)', opacity:0 },
                { transform:'scale(1)', opacity:1, offset:.2 },
                { transform:'scale(' + (state.goal ? 5 : 2) + ')', opacity:0 }
            ],{delay:(state.flight ? 320 : 190) + i*65,duration:state.goal ? 680 : 400,easing:'ease-out'});
        });
        if (state.flight) {
            const origin = point(previous.bot);
            const line = get('ballTrack');
            line.style.color = colour;
            line.setAttribute('x1',origin[0]); line.setAttribute('y1',origin[1]);
            line.setAttribute('x2',dest[0]); line.setAttribute('y2',dest[1]);
            line.animate([
                { strokeDashoffset:1, opacity:0 },
                { strokeDashoffset:0, opacity:1, offset:.6 },
                { strokeDashoffset:0, opacity:0 }
            ],{duration:520,easing:'ease-out'});
        }
    }
    function tick() {
        const cmd = plan.steps[cursor++];
        trace(cmd.line);
        const previous = state;
        state = advance(state,cmd);
        ballAction(previous);
        draw(true);
        message = 'Step {n}';
        if (state.error) {
            tone = 'error';
            message = state.error;
            running = false;
            plan = null;
        } else if (state.goal) {
            running = false;
            timer = setTimeout(finish,480);
        } else if (cursor===plan.steps.length) {
            message = 'Program ended. Add a shot or adjust your moves.';
            running = false;
            plan = null;
        } else if (running) timer = setTimeout(tick,state.flight ? 680 : 520);
        status();
    }
    let worker, session = 0, loading = false, runtime;
    const workerURL = new URL('python-worker.mjs',document.currentScript.src);
    async function unpack(name) {
        const url = new URL('../vendor/python/' + name + '.bin',workerURL);
        const response = await fetch(url,{signal:AbortSignal.timeout(30000)});
        if (!response.ok) throw Error('Runtime unavailable');
        const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
        return new Response(stream).arrayBuffer();
    }
    function ready() {
        if (!runtime) runtime = Promise.all([
            unpack('cpython').then(data=>WebAssembly.compile(data)), unpack('stdlib')
        ]).catch(error=>{ runtime = null; throw error; });
        return runtime;
    }
    function stopPython() {
        session++;
        worker?.terminate();
        worker = null;
        loading = false;
    }
    async function execute(single) {
        reset();
        const id = session;
        loading = true;
        message = 'Starting Python…';
        status();
        const complete = result => {
            if (id!==session) return;
            clearTimeout(timer);
            stopPython();
            get('output').textContent = result.output || '';
            get('output').hidden = !result.output;
            const compiled = result.error ? result : planMoves(program.value,result.actions);
            if (compiled.error) {
                trace(compiled.line);
                message = compiled.error;
                tone = 'error';
                status();
                return;
            }
            plan = compiled;
            play(single);
        };
        try {
            const [module,library] = await ready();
            if (id!==session) return;
            worker = new Worker(workerURL,{type:'module'});
            worker.onmessage = event => complete(event.data);
            worker.onerror = () => complete({error:'Could not load Python. Try again.',line:0});
            timer = setTimeout(()=>complete({error:'Time limit reached. Check your loops.',line:0}),3000);
            worker.postMessage({module,library,code:program.value,helpers:get('helpers').textContent});
        } catch {
            complete({error:'Could not load Python. Try again.',line:0});
        }
    }
    function run(single=false) {
        if (loading || (state.goal && !won)) return;
        if (running) {
            clearTimeout(timer);
            running = false;
            status();
            return;
        }
        if (!plan || won) execute(single);
        else play(single);
    }
    function play(single) {
        running = !single;
        tick();
    }
    get('run').onclick = () => run();
    get('step').onclick = () => run(true);
    get('reset').onclick = reset;
    get('resetCode').onclick = () => edit(stages[level].draft);
    get('undo').onclick = () => edit(history[level].pop(),false);
    get('clear').onclick = () => edit('');
    get('next').onclick = () => {
        select((level+1)%stages.length);
    };
    program.addEventListener('input',()=>edit(program.value));
    program.addEventListener('focus',()=>get('match').classList.remove('playback'));
    program.addEventListener('scroll',syncScroll);
    program.addEventListener('keydown',event=>{
        if (event.key==='Enter' && (event.ctrlKey || event.metaKey)) {
            event.preventDefault();
            run();
        }
    });
    select(0);
    if ('IntersectionObserver' in window) {
        new IntersectionObserver(([entry])=>{
            entry.target.classList.toggle('offscreen',!entry.isIntersecting);
        }).observe(get('arena'));
    }
    program.addEventListener('focus',()=>ready().catch(()=>{}),{once:true});
    document.addEventListener('i18n:applied',labels);
})();
