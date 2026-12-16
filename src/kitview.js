// Page for "type in, get the result" tools (kit/*): fields on one side, the answer on the other,
// worked out again on every keystroke. The tool's code loads on demand (kit/registry.js loadSection).
import { loadSection, kitById } from './kit/registry.js';
import { kitHeadHTML, kitInfoHTML, esc } from './shell.js';
import { todayISO, InputError } from './kit/lib.js';

const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
let live = 0; // bumps on every kit page open, so a slow module load can't draw into a page the user left
// One controller per open kit page, aborted when the router leaves it: live tools (timers, camera) stop
// their intervals, sounds and camera tracks, and picture URLs are released.
let ac = null;
export const leaveKit = () => { ac?.abort(); ac = null; };

function save(name, blob) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

// SVG -> PNG `width` pixels wide, drawn without smoothing so QR and barcode edges stay sharp.
async function svgToPng(svg, width) {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const w = Math.round(width), hgt = Math.max(1, Math.round((width * img.naturalHeight) / img.naturalWidth));
    const c = Object.assign(document.createElement('canvas'), { width: w, height: hgt });
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(img, 0, 0, w, hgt);
    const blob = await new Promise((res) => c.toBlob(res, 'image/png'));
    if (!blob) throw new Error('canvas.toBlob gave nothing');
    return blob;
  } finally { URL.revokeObjectURL(url); }
}

// A button that runs an async job, shows it is busy, and says so plainly when the job fails.
function jobButton(label, busyLabel, job) {
  const b = h(`<button type="button" class="kit-btn">${esc(label)}</button>`);
  b.onclick = async () => {
    if (b.disabled) return;
    b.disabled = true; b.textContent = busyLabel;
    try { await job(); b.textContent = label; } catch (e) {
      console.error('kit download failed', label, e);
      b.textContent = e instanceof InputError ? e.message : 'That did not work. Try again.';
      setTimeout(() => { b.textContent = label; }, 3000);
    } finally { b.disabled = false; }
  };
  return b;
}

// Black or white text, whichever reads better on this colour.
const ink = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#000' : '#fff';
};

function fieldEl(fd, value) {
  const id = `k-${fd.key}`;
  if (fd.type === 'checkbox') return h(`<label class="opt check" data-key="${fd.key}"><input id="${id}" name="${fd.key}" type="checkbox" ${value ? 'checked' : ''}> ${esc(fd.label)}</label>`);
  const lab = `<span>${esc(fd.label)}</span>`;
  let ctl;
  if (fd.type === 'select') {
    const opt = ([v, l]) => `<option value="${esc(v)}" ${String(v) === String(value) ? 'selected' : ''}>${esc(l)}</option>`;
    ctl = `<select id="${id}" name="${fd.key}">${fd.groups ? fd.groups.map(([g, list]) => `<optgroup label="${esc(g)}">${list.map(opt).join('')}</optgroup>`).join('') : fd.choices.map(opt).join('')}</select>`;
  } else if (fd.type === 'textarea') ctl = `<textarea id="${id}" name="${fd.key}" rows="${fd.rows || 5}" spellcheck="false">${esc(value)}</textarea>`;
  else if (fd.type === 'color') ctl = `<input id="${id}" name="${fd.key}" type="color" value="${esc(value)}">`;
  else if (fd.type === 'number') {
    ctl = `<input id="${id}" name="${fd.key}" type="number" ${fd.min >= 0 ? 'inputmode="decimal"' : ''} step="${fd.step === undefined ? 'any' : fd.step}" ${fd.min !== undefined ? `min="${fd.min}"` : ''} ${fd.max !== undefined ? `max="${fd.max}"` : ''} value="${esc(value)}">`;
  } else ctl = `<input id="${id}" name="${fd.key}" type="${fd.type === 'date' || fd.type === 'time' ? fd.type : 'text'}" value="${esc(value)}" ${fd.type === 'text' ? 'spellcheck="false" autocomplete="off"' : ''}>`;
  return h(`<label class="opt" data-key="${fd.key}" for="${id}">${lab}${ctl}</label>`);
}

// when: { key: value } or { key: [value, value] }: the field shows only for those choices.
export const shown = (fd, v) => !fd.when || Object.entries(fd.when).every(([k, want]) => [want].flat().map(String).includes(String(v[k])));

function resultEl(r, rerun, urls) {
  const box = h('<div class="kit-res"></div>');
  const [first, ...rest] = r.items;
  box.append(h(`<div class="kit-main"><span>${esc(first[0])}</span><output>${esc(first[1])}</output></div>`));
  if (rest.length) box.append(h(`<dl class="kit-list">${rest.map(([k, val]) => `<div><dt>${esc(k)}</dt><dd>${esc(val)}</dd></div>`).join('')}</dl>`));
  if (r.note) box.append(h(`<p class="kit-note">${esc(r.note)}</p>`));
  let svg = null;
  if (r.image) {
    // Shown through <img> from a blob URL: a picture never runs scripts, whatever the SVG holds.
    svg = typeof r.image.svg === 'function' ? r.image.svg() : r.image.svg;
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    urls.push(url);
    const fig = h(`<figure class="kit-img"><img alt="${esc(r.image.alt || '')}"></figure>`);
    fig.querySelector('img').src = url;
    box.append(fig);
  }
  if (r.swatches) {
    const sw = h('<div class="kit-swatches"></div>');
    for (const hex of r.swatches) {
      const b = h(`<button type="button" class="kit-swatch" title="Copy ${esc(hex)}">${esc(hex)}</button>`);
      b.style.background = hex; b.style.color = ink(hex); // CSSOM: allowed by the style policy
      b.onclick = async () => {
        try { await navigator.clipboard.writeText(hex); b.textContent = 'Copied'; } catch { b.textContent = hex; }
        setTimeout(() => { b.textContent = hex; }, 1200);
      };
      sw.append(b);
    }
    box.append(sw);
  }
  const acts = h('<div class="kit-acts"></div>');
  if (r.again) {
    const again = h(`<button type="button" class="kit-btn kit-again">${esc(r.again)}</button>`);
    again.onclick = rerun;
    acts.append(again);
  }
  const copyText = r.text ?? r.items.map(([k, val]) => `${k}: ${val}`).join('\n');
  const copy = h('<button type="button" class="kit-btn">Copy result</button>');
  copy.onclick = async () => {
    try { await navigator.clipboard.writeText(copyText); copy.textContent = 'Copied'; } catch { copy.textContent = 'Copy failed: select the text instead'; }
    setTimeout(() => { copy.textContent = 'Copy result'; }, 1600);
  };
  acts.append(copy);
  if (svg) {
    const base = r.image.name || 'image';
    acts.append(jobButton('Download PNG', 'Making PNG…', async () => save(`${base}.png`, await svgToPng(svg, r.image.png || 1024))));
    acts.append(jobButton('Download SVG', 'Saving…', async () => save(`${base}.svg`, new Blob([svg], { type: 'image/svg+xml' }))));
  }
  for (const file of r.files || (r.file ? [r.file] : [])) {
    // make(): built only on click, so heavy code (the PDF engine) loads only when someone wants the file.
    acts.append(jobButton(file.label || `Download ${file.name}`, 'Preparing…', async () => save(file.name, new Blob([file.data ?? await file.make()], { type: file.type }))));
  }
  box.append(acts);
  if (r.table) {
    // tabindex + label: the table scrolls, so keyboard users must be able to focus it.
    box.append(h(`<div class="results-wrap" tabindex="0" role="region" aria-label="${esc(r.table.head.join(', '))} table"><table class="results kit-table"><thead><tr>${r.table.head.map((x) => `<th>${esc(x)}</th>`).join('')}</tr></thead>
      <tbody>${r.table.rows.map((row) => `<tr>${row.map((x) => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`));
  }
  return box;
}

export async function kitPage(frame, t) {
  const my = ++live;
  leaveKit();
  const page = (ac = new AbortController());
  const urls = [];
  const freeUrls = () => { for (const u of urls.splice(0)) URL.revokeObjectURL(u); };
  page.signal.addEventListener('abort', freeUrls);
  const main = h(`<main class="pick kit">${kitHeadHTML(t)}<div class="kit-box" aria-busy="true"><p class="muted">Loading…</p></div></main>`);
  frame(main);
  let mod;
  try { mod = await loadSection(t.sec); } catch (e) {
    // Usually a new version was deployed and the old file name is gone, or the connection dropped.
    console.error('kit load failed', t.id, e);
    if (my !== live) return;
    const box = main.querySelector('.kit-box');
    box.removeAttribute('aria-busy');
    box.replaceChildren(h('<p class="err" role="alert">This tool could not be loaded. Check your connection and reload the page.</p>'));
    const btn = h('<button type="button" class="kit-btn">Reload</button>');
    btn.onclick = () => location.reload();
    box.append(btn);
    return;
  }
  if (my !== live || !main.isConnected || page.signal.aborted) return;
  const def = mod.TOOLS[t.id];
  const v = Object.fromEntries(def.fields.map((fd) => [fd.key, fd.def === 'today' ? todayISO() : fd.def]));
  const box = main.querySelector('.kit-box');
  box.removeAttribute('aria-busy');
  const form = h('<form class="kit-form" novalidate></form>');
  const out = h('<section class="kit-out"></section>');
  const res = h('<div aria-live="polite"></div>');
  const liveHost = def.live ? h('<div class="kit-live"></div>') : null;
  if (liveHost) out.append(liveHost);
  if (def.compute) out.append(res);
  if (def.note) form.append(h(`<p class="note">${esc(def.note)}</p>`));
  for (const fd of def.fields) form.append(fieldEl(fd, v[fd.key]));
  if (!def.fields.length) form.hidden = true;
  box.replaceChildren(form, out);
  if (!def.fields.length) box.classList.add('one');
  const info = kitInfoHTML(t, def.content);
  if (info) main.append(h(info));

  const visible = () => Object.fromEntries(def.fields.filter((fd) => shown(fd, v)).map((fd) => [fd.key, v[fd.key]]));
  // Live tools (timers, camera) get their own area, the current values and the page's abort signal.
  const widget = def.live ? def.live({ host: liveHost, signal: page.signal, values: visible, h, esc }) : null;
  const update = () => {
    for (const fd of def.fields) form.querySelector(`[data-key="${fd.key}"]`).hidden = !shown(fd, v);
    const vis = visible();
    if (!def.compute) { widget?.update?.(vis, true); return; }
    let r;
    freeUrls();
    try { r = def.compute(vis); } catch (e) {
      if (!(e instanceof InputError)) console.error('kit compute failed', t.id, e);
      res.replaceChildren(h(`<p class="err" role="alert">${esc(e instanceof InputError ? e.message : 'Something went wrong with this calculation. Check the numbers and try again.')}</p>`));
      widget?.update?.(vis, false);
      return;
    }
    res.replaceChildren(resultEl(r, update, urls));
    widget?.update?.(vis, true, r);
  };
  const read = (e) => {
    const el = e.target;
    if (!el.name) return;
    const val = el.type === 'checkbox' ? el.checked : el.value;
    // 'change' also fires when a box loses focus; redrawing then would swallow a click on Copy or Download.
    if (v[el.name] === val) return;
    v[el.name] = val;
    update();
  };
  form.addEventListener('input', read);
  form.addEventListener('change', read);
  form.addEventListener('submit', (e) => e.preventDefault());
  update();
}

export { kitById };
