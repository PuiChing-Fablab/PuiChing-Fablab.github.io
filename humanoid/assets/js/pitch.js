/* Code Kick. Each cell represents 0.1 m. The field and body axes follow lessons 5 and 28.
   The Python runtime returns a sequence of robot actions for playback. */
(function () {
    'use strict';
    const forward = 'move_for(robot, 0.1, 0, 0, 1)';
    const left = 'move_for(robot, 0, 0.1, 0, 1)';
    const right = 'move_for(robot, 0, -0.1, 0, 1)';
    const turn = 'move_for(robot, 0, 0, pi/2, 1)';
    const commands = [
        [forward, 'Forward', 'arrow-up'], [left, 'Step left', 'arrow-left'],
        [right, 'Step right', 'arrow-right'], [turn, 'Turn left', 'arrow-counterclockwise'],
        [turn.replace('pi','-pi'), 'Turn right', 'arrow-clockwise'],
        ['pass_ball()', 'Pass', 'people'], ['robot.Shoot()', 'Shoot', 'crosshair'],
        ['for i in range(2):\n    ' + forward, 'Loop', 'repeat']
    ];
    const stages = [
        { name: 'Blind corner', task: 'Start facing up. Pick up the ball and turn towards the goal.',
          hint: 'Move forward for 2 seconds. Turn right once before shooting.',
          start: [-2,-2,1], ball: [-2,0], rivals: [[-1,-1],[0,-2],[3,1]], par: 3, draft: forward },
        { name: 'Break the line', task: 'Dribble around the red defenders to open a shooting lane.',
          hint: 'Pick up the ball. Go one row up, move past the wall, then step right.',
          start: [-4,0,0], ball: [-3,0], rivals: [[-1,0],[0,0],[-2,-1],[1,-1],[2,2]], par: 5, draft: '' },
        { name: 'Staircase', task: 'Find the repeating path through the defence. Use a loop to earn three stars.',
          hint: 'Repeat three times: move forward two cells, then step left once. Shoot outside the loop.',
          start: [-4,-3,0], ball: [-2,-3], rivals: [[-4,-2],[-3,-2],[-1,-3],[-2,-1],[-1,-1],[1,-2],[0,0],[1,0],[3,-1]], par: 4, draft: '' },
        { name: 'Indirect free kick', task: 'Win the ball, pass through the gap and beat the last defender.',
          hint: 'Reach the ball, turn right and pass. No. 7 can sidestep left after moving forward twice.',
          start: [-4,2,0], ball: [-2,2], mate: [-2,-1,0], rivals: [[0,2],[-1,0],[1,-1],[2,1],[3,-2]], par: 6, draft: '' },
        { name: 'The final', task: 'All three robots must touch the ball. After each pass you control the receiver.',
          hint: 'Pass up to No. 7, then right to No. 8. No. 8 faces down. Step left to avoid the defender.',
          start: [-4,-2,0], ball: [-2,-2], mate: [-2,2,0], extra: [2,2,3],
          rivals: [[-1,-2],[0,-1],[0,0],[1,0],[2,1],[3,-1],[-3,-1],[4,2]], par: 8, draft: '' }
    ];
    const vectors = [[1,0],[0,1],[-1,0],[0,-1]];
    const directions = ['right','up','left','down'];
    const same = (a,b) => !!(a && b && a[0] === b[0] && a[1] === b[1]);
    const bad = (line, error) => ({error, line});

    // Validate only the simulated motion. CPython has already run the program.
    function planMoves(source, actions) {
        const steps = [];
        if (!Array.isArray(actions) || !actions.length) return bad(0,'Add a movement or a shot to play.');
        for (const [line,type,vx,vy,yaw,seconds] of actions) {
            if (type==='move') {
                const units = yaw ? yaw * seconds * 2 / Math.PI : (vx || vy) * seconds * 10;
                if (![vx,vy,yaw,seconds].every(Number.isFinite) ||
                    [vx,vy,yaw].filter(Boolean).length !== 1 || !(seconds>0 && seconds<=10) ||
                    Math.abs(vx)>.5 || Math.abs(vy)>.5 || Math.abs(yaw)>Math.PI ||
                    !Math.round(units) || Math.abs(units-Math.round(units))>.00001) {
                    return bad(line,'Use one axis. Move in whole cells or turn in quarter turns.');
                }
                for (let i=0;i<Math.abs(Math.round(units));i++) {
                    steps.push({line, type:yaw?'turn':vy?'side':'walk', sign:Math.sign(units)});
                }
            } else if (type==='shoot' || type==='pass_ball') steps.push({line,type});
            else return bad(line,'Python stopped. Check your program.');
            if (steps.length>64) return bad(line,'Use at most 64 steps.');
        }
        const count = source.split('\n').filter(s=>s.trim() && !s.trimStart().startsWith('#')).length;
        return {steps, count};
    }
    function start(stage) {
        return {bot:stage.start, mate:stage.mate, extra:stage.extra, ball:stage.ball, held:false,
            numbers:{bot:9,mate:7,extra:8}, touches:[9], path:[stage.start], rivals:stage.rivals};
    }
    function advance(s,cmd) {
        const [x,y,d] = s.bot;
        const [dx,dy] = vectors[d];
        const next = {...s, line:cmd.line, flight:null};
        const fail = error => ({...next,error});
        const blocked = pos => s.rivals.some(r=>same(pos,r));
        if (cmd.type==='turn') {
            next.bot=[x,y,(d+cmd.sign+4)%4];
        } else if (cmd.type==='walk'||cmd.type==='side') {
            const [vx,vy] = cmd.type==='side' ? [-dy,dx] : [dx,dy];
            const dest=[x+vx*cmd.sign,y+vy*cmd.sign,d];
            if (Math.abs(dest[0])>4 || Math.abs(dest[1])>3) return fail('Outside the pitch. Change direction.');
            if (blocked(dest) || same(dest,s.mate) || same(dest,s.extra)) return fail('Robot in the way. Try a sidestep.');
            next.bot=dest;
            next.path=s.path.concat([dest]);
            if (same(dest,s.ball)) { next.held=true; next.ball=null; }
        } else {
            if (!s.held) return fail('Walk onto the ball first.');
            const pass = cmd.type==='pass_ball';
            if (pass && !s.mate) return fail('No teammate on this pitch.');
            if (!pass && s.extra && s.touches.length<3) return fail('All three robots must touch the ball.');
            if (!pass && s.mate && s.touches.length<2) return fail('Pass before shooting on an indirect free kick.');
            for (let i=1;i<=10;i++) {
                const dest=[x+dx*i,y+dy*i];
                if (blocked(dest)) return fail('Intercepted! Find a clear lane.');
                const receiver = ['mate','extra'].find(key=>same(s[key],dest));
                if (receiver) {
                    if (!pass) return fail('Your teammate is in the way. Try passing.');
                    next.bot=s[receiver];
                    next[receiver]=s.bot;
                    next.numbers={...s.numbers,bot:s.numbers[receiver],[receiver]:s.numbers.bot};
                    next.touches=[...new Set([...s.touches,next.numbers.bot])];
                    next.path=s.path.concat([next.bot]);
                    next.flight=dest;
                    return next;
                }
                if (Math.abs(dest[0])>4 || Math.abs(dest[1])>3) {
                    if (pass) return fail('Face your teammate before passing.');
                    if (dest[0]!==5 || dest[1]!==0) return fail('Aim right along the centre row.');
                    return {...next,goal:true,held:false,ball:dest,flight:dest};
                }
            }
        }
        return next;
    }
    function stars(count, par) { return count<=par ? 3 : count<=par+2 ? 2 : 1; }
    const api = {stages,commands,planMoves,start,advance,stars,vectors,directions};
    if (typeof module!=='undefined' && module.exports) module.exports=api;
    else window.CodeKick=api;
})();
