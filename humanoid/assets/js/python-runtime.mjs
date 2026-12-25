// A fresh CPython instance receives an in-memory standard library and two source
// files. No browser, network, or host filesystem API is exposed to Python.
import WASI from '../vendor/wasi/wasi.js';
import {File, OpenFile, ConsoleStdout, PreopenDirectory} from '../vendor/wasi/fs_mem.js';
import {ERRNO_PERM} from '../vendor/wasi/wasi_defs.js';

const runner = String.raw`
import json, sys
scope = {"__name__": "__main__"}
result = {}
try:
    with open("pitch.py", encoding="utf-8") as file:
        exec(compile(file.read(), "pitch.py", "exec"), scope)
    robot = scope["robot"]
    with open("striker.py", encoding="utf-8") as file:
        exec(compile(file.read(), "striker.py", "exec"), scope)
    result["actions"] = robot.actions
except BaseException as exc:
    line = getattr(exc, "lineno", 1)
    tb = exc.__traceback__
    while tb:
        if tb.tb_frame.f_code.co_filename == "striker.py":
            line = tb.tb_lineno
        tb = tb.tb_next
    result = {"line": line, "error": type(exc).__name__ + ": " + str(exc)[:300]}
print(json.dumps(result), file=sys.__stderr__)
`;

export async function execute(module, library, helpers, code) {
    const source = text => new File(new TextEncoder().encode(text),{readonly:true});
    const root = new PreopenDirectory('.',[
        ['py.zip',new File(library,{readonly:true})],
        ['pitch.py',source(helpers)], ['striker.py',source(code)]
    ]);
    let data = '', output = '';
    const dec = new TextDecoder();
    const wasi = new WASI(['python','-B','-S','-X','utf8','-c',runner],
        ['PYTHONHOME=.','PYTHONPATH=py.zip','PYTHONUTF8=1'],[
            new OpenFile(new File([], {readonly:true})),
            new ConsoleStdout(bytes => {
                if (output.length < 4096) output += dec.decode(bytes.subarray(0,8192),{stream:true}).slice(0,4096-output.length);
            }),
            new ConsoleStdout(bytes => {
                if (data.length + bytes.length > 32768) throw Error('Output limit');
                data += new TextDecoder().decode(bytes);
            }), root
        ],{debug:false});
    const api = wasi.wasiImport;
    const open = api.path_open;
    api.path_open = (...args) => args[4] ? ERRNO_PERM : open(...args);
    for (const key of Object.keys(api)) {
        if (/^path_(create|remove|link|rename|unlink|symlink)|^fd_(allocate|filestat_set_size|pwrite)/.test(key)) {
            api[key] = () => ERRNO_PERM;
        }
    }
    const instance = await WebAssembly.instantiate(module,{wasi_snapshot_preview1:api});
    const exit = wasi.start(instance);
    if (exit || !data.trim()) throw Error('Python stopped');
    const result = JSON.parse(data.trim().split('\n').pop());
    return {...result,output:output.trimEnd()};
}
