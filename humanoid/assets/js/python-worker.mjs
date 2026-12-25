import {execute} from './python-runtime.mjs';

self.onmessage = async event => {
    const {module,library,helpers,code} = event.data;
    try {
        self.postMessage(await execute(module,library,helpers,code));
    } catch {
        self.postMessage({error:'Python stopped. Check your program.',line:1});
    }
};
