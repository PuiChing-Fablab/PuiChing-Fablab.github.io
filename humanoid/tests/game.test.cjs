const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {gunzipSync} = require('node:zlib');
const {stages,commands,start,advance,planMoves,stars} = require('../assets/js/pitch.js');

const read = name=>readFileSync(join(__dirname,'..',name));
const load = name=>gunzipSync(read('assets/vendor/python/'+name+'.bin'));
const library = load('stdlib');
const runtime = WebAssembly.compile(load('cpython'));
const helpers = read('pages/game.html').toString().split('id="helpers">')[1].split('</code>')[0]
    .replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&quot;','"').replaceAll('&#x27;',"'").replaceAll('&amp;','&');
const [forward,left,right,turnL,turnR,pass,shoot] = commands.map(([source])=>source);
const walk = seconds => forward.replace(', 1)',', '+seconds+')');
async function run(code) {
    const {execute} = await import('../assets/js/python-runtime.mjs');
    return execute(await runtime,library,helpers,code);
}
async function play(i,...lines) {
    const code = lines.join('\n');
    const result = await run(code);
    assert.ok(!result.error,result.error);
    const plan = planMoves(code,result.actions);
    assert.ok(!plan.error,plan.error);
    let state = start(stages[i]);
    for (const step of plan.steps) {
        state = advance(state,step);
        if (state.error || state.goal) break;
    }
    return state;
}
const solutions = [
    [walk(2),turnR,shoot],
    [forward,left,walk(4),right,shoot],
    ['for i in range(3):','    '+walk(2),'    '+left,shoot],
    [walk(2),turnR,pass,walk(2),left,shoot],
    [walk(2),turnL,pass,pass,left,walk(2),turnL,shoot]
];
test('the three inline Python examples produce the actions they teach',async()=>{
    const html = read('pages/game.html').toString();
    const guide = html.split('<section class="kick-notes"')[1].split('</section>')[0];
    assert.doesNotMatch(guide,/<a\s/);
    const samples = Array.from(guide.matchAll(/<code>([^<]+)<\/code>/g), m=>m[1]);
    const expected = [['walk','turn'],['walk','walk'],['pass_ball','shoot']];
    assert.equal(samples.length,expected.length);
    for (const [i,source] of samples.entries()) {
        const {actions,error} = await run(source);
        assert.ok(!error,error);
        assert.deepEqual(planMoves(source,actions).steps.map(step=>step.type),expected[i]);
    }
});
stages.forEach(({name,par},i)=>{
    test(name + ' can be solved in CPython for three stars',async()=>{
        const snapshot = JSON.stringify(stages[i]);
        const state = await play(i,...solutions[i]);
        assert.ok(state.goal,state.error);
        assert.deepEqual(state.ball,[5,0]);
        assert.equal(stars(solutions[i].length,par),3);
        assert.equal(JSON.stringify(stages[i]),snapshot);
    });
});
test('actual Python imports, variables, functions, loops, branches and UTF-8 output',async()=>{
    const source = [
        'import math', 'def run_up(distance):', '    for i in range(distance):',
        '        '+forward,'run_up(2)', 'if math.sqrt(4) == 2:', '    '+turnR, 'print("入球", 2**3)',shoot
    ].join('\n');
    const result = await run(source);
    assert.equal(result.output,'入球 8');
    const plan = planMoves(source,result.actions);
    assert.deepEqual(plan.steps.map(s=>s.line),[4,4,7,9]);
    assert.equal(plan.count,9);
    assert.ok((await play(0,source)).goal);
    assert.equal(stars(5,3),2);
    assert.equal(stars(6,3),1);
});
test('the movement helper sends velocity, repeated commands and a final stop',async()=>{
    const {output,actions} = await run([
        'class Spy(PitchRobot):','    def Move(self, *v):','        print("move", *v)',
        '        super().Move(*v)','    def MoveCommand(self, *v):','        print("repeat")',
        'move_for(Spy(), 0.1, 0, 0, 0.3)'
    ].join('\n'));
    assert.equal(output,'move 0.1 0 0\nrepeat\nrepeat\nrepeat\nmove 0.0 0.0 0.0');
    assert.deepEqual(actions,[]);
    const res = await run('robot.Move(0.1, 0, 0)\ntime.sleep(2)\nrobot.Move(0,0,0)');
    assert.deepEqual(res.actions,[[3,'move',0.1,0,0,2]]);
});
test('body axes, rotation and negative velocity',async()=>{
    assert.deepEqual((await play(0,left)).bot,[-3,-2,1]);
    assert.deepEqual((await play(0,turnR,forward.replace('0.1','-0.1'))).bot,[-3,-2,0]);
    assert.deepEqual((await play(0,turnR,turnR,turnR,turnR)).bot,stages[0].start);
});
test('Python errors, limited output, storage isolation and motion budget',async()=>{
    assert.match((await run('if True print(3)')).error,/SyntaxError/);
    assert.equal((await run('# test\n1/0')).line,2);
    assert.match((await run('open("test","w")')).error,/Error/);
    assert.equal((await run('print("x"*6500)')).output.length,4096);
    assert.match((await run('for i in range(65):\n    robot.Shoot()')).error,/64/);
    const {actions} = await run('for i in range(9):\n    '+walk(10));
    assert.equal(planMoves('',actions).line,2);
    assert.ok(planMoves('',[[1,'move',.1,.1,0,1]]).error);
    assert.ok(planMoves('',[[1,'move',0,0,1,1]]).error);
    assert.ok(planMoves('',[[1,'move',.04,0,0,1]]).error);
});
test('possession, collisions, interceptions, pitch edges and aim',async()=>{
    assert.match((await play(0,shoot)).error,/ball/);
    assert.match((await play(1,walk(4))).error,/Robot/);
    assert.match((await play(1,forward,shoot)).error,/Intercepted/);
    assert.match((await play(1,left,left,left,left)).error,/Outside/);
    assert.match((await play(0,walk(2),shoot)).error,/Aim/);
    assert.match((await play(0,walk(2),pass)).error,/No teammate/);
});
test('free kick and final require distinct receivers',async()=>{
    assert.match((await play(3,walk(2),shoot)).error,/Pass/);
    assert.match((await play(3,walk(2),pass)).error,/Intercepted/);
    assert.match((await play(3,walk(2),turnL,pass)).error,/Face/);
    const state = await play(3,walk(2),turnR,pass);
    assert.ok(state.held && state.numbers.bot===7);
    assert.deepEqual(state.bot,stages[3].mate);
    assert.deepEqual(state.flight,[-2,-1]);
    assert.equal((await play(3,walk(2),turnR,pass,forward)).flight,null);
    assert.match((await play(4,walk(2),turnL,pass,shoot)).error,/three/);
    assert.deepEqual((await play(4,...solutions[4])).touches,[9,7,8]);
});
