// On-device Ghostscript (render.js deviceGs). The WASM is downloaded and compiled once per worker; every job gets
// a fresh instance so memory from the last file is freed. Replies { out } or { error: 'refused'|'memory'|'download' }.
import loadGs from '@okathira/ghostpdl-wasm';
import wasmUrl from '@okathira/ghostpdl-wasm/gs.wasm?url';
import { compressArgs } from './gs-args.js';

let mod;

async function compile() {
  let res;
  try { res = await fetch(wasmUrl); } catch { return null; }
  if (!res.ok) return null;
  const bytes = await res.arrayBuffer(); // not compileStreaming: it refuses a missing/odd Content-Type
  return WebAssembly.compile(bytes);
}

async function instance() {
  let fail;
  const failed = new Promise((_, reject) => { fail = reject; });
  const go = async (imports, done) => {
    try { done(await WebAssembly.instantiate(mod, imports), mod); } catch (e) { fail(e); }
  };
  return Promise.race([failed, loadGs({ print() {}, printErr() {}, instantiateWasm: (imports, done) => { void go(imports, done); return {}; } })]);
}

onmessage = async ({ data: { id, bytes, params } }) => {
  try {
    mod ??= await compile();
    if (!mod) return postMessage({ id, error: 'download' });
    const gs = await instance();
    const { flags, ps } = compressArgs(params);
    gs.FS.writeFile('/in.pdf', bytes);
    if (ps) gs.FS.writeFile('/fit.ps', ps);
    const code = gs.callMain([...flags, '-sOutputFile=/out.pdf', ...(ps ? ['/fit.ps'] : []), '/in.pdf']);
    if (code) return postMessage({ id, error: 'refused' });
    const out = gs.FS.readFile('/out.pdf');
    postMessage({ id, out }, [out.buffer]);
  } catch (e) {
    // Out of memory shows up as RangeError (can't grow memory) or Emscripten's OOM abort; anything else (exit codes,
    // traps on odd files) is treated as Ghostscript refusing the file, and the caller falls back on this device.
    const memory = e instanceof RangeError || /out of memory|OOM|enlarge memory|allocation failed/i.test(String(e?.message || e));
    postMessage({ id, error: memory ? 'memory' : 'refused' });
  }
};
