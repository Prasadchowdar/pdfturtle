// Page for "type in, get the result" tools (kit/*): fields on one side, the answer on the other,
// worked out again on every keystroke. The tool's code loads on demand (kit/registry.js loadSection).
import { loadSection, kitById } from './kit/registry.js';
import { kitHeadHTML, kitInfoHTML, esc } from './shell.js';
import { todayISO, InputError } from './kit/lib.js';

const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
let live = 0; // bumps on every kit page open, so a slow module load can't draw into a page the user left

function fieldEl(fd, value) {
  const id = `k-${fd.key}`;
  if (fd.type === 'checkbox') return h(`<label class="opt check" data-key="${fd.key}"><input id="${id}" name="${fd.key}" type="checkbox" ${value ? 'checked' : ''}> ${esc(fd.label)}</label>`);
  const lab = `<span>${esc(fd.label)}</span>`;
  let ctl;
  if (fd.type === 'select') {
    const opt = ([v, l]) => `<option value="${esc(v)}" ${String(v) === String(value) ? 'selected' : ''}>${esc(l)}</option>`;
    ctl = `<select id="${id}" name="${fd.key}">${fd.groups ? fd.groups.map(([g, list]) => `<optgroup label="${esc(g)}">${list.map(opt).join('')}</optgroup>`).join('') : fd.choices.map(opt).join('')}</select>`;
  } else if (fd.type === 'textarea') ctl = `<textarea id="${id}" name="${fd.key}" rows="5" spellcheck="false">${esc(value)}</textarea>`;
  else if (fd.type === 'number') {
    ctl = `<input id="${id}" name="${fd.key}" type="number" ${fd.min >= 0 ? 'inputmode="decimal"' : ''} step="${fd.step === undefined ? 'any' : fd.step}" ${fd.min !== undefined ? `min="${fd.min}"` : ''} ${fd.max !== undefined ? `max="${fd.max}"` : ''} value="${esc(value)}">`;
  } else ctl = `<input id="${id}" name="${fd.key}" type="${fd.type === 'date' || fd.type === 'time' ? fd.type : 'text'}" value="${esc(value)}" ${fd.type === 'text' ? 'spellcheck="false" autocomplete="off"' : ''}>`;
  return h(`<label class="opt" data-key="${fd.key}" for="${id}">${lab}${ctl}</label>`);
}

const shown = (fd, v) => !fd.when || Object.entries(fd.when).every(([k, want]) => String(v[k]) === String(want));

function resultEl(r) {
  const box = h('<div class="kit-res"></div>');
  const [first, ...rest] = r.items;
  box.append(h(`<div class="kit-main"><span>${esc(first[0])}</span><output>${esc(first[1])}</output></div>`));
  if (rest.length) box.append(h(`<dl class="kit-list">${rest.map(([k, val]) => `<div><dt>${esc(k)}</dt><dd>${esc(val)}</dd></div>`).join('')}</dl>`));
  if (r.note) box.append(h(`<p class="kit-note">${esc(r.note)}</p>`));
  const acts = h('<div class="kit-acts"></div>');
  const copyText = r.text ?? r.items.map(([k, val]) => `${k}: ${val}`).join('\n');
  const copy = h('<button type="button" class="kit-btn">Copy result</button>');
  copy.onclick = async () => {
    try { await navigator.clipboard.writeText(copyText); copy.textContent = 'Copied'; } catch { copy.textContent = 'Copy failed: select the text instead'; }
    setTimeout(() => { copy.textContent = 'Copy result'; }, 1600);
  };
  acts.append(copy);
  if (r.file) {
    const dl = h(`<button type="button" class="kit-btn">${esc(r.file.label || `Download ${r.file.name}`)}</button>`);
    dl.onclick = () => {
      const url = URL.createObjectURL(new Blob([r.file.data], { type: r.file.type }));
      const a = Object.assign(document.createElement('a'), { href: url, download: r.file.name });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    };
    acts.append(dl);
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
  if (my !== live || !main.isConnected) return;
  const def = mod.TOOLS[t.id];
  const v = Object.fromEntries(def.fields.map((fd) => [fd.key, fd.def === 'today' ? todayISO() : fd.def]));
  const box = main.querySelector('.kit-box');
  box.removeAttribute('aria-busy');
  const form = h('<form class="kit-form" novalidate></form>');
  const out = h('<section class="kit-out" aria-live="polite"></section>');
  if (def.note) form.append(h(`<p class="note">${esc(def.note)}</p>`));
  for (const fd of def.fields) form.append(fieldEl(fd, v[fd.key]));
  box.replaceChildren(form, out);
  const info = kitInfoHTML(t, def.content);
  if (info) main.append(h(info));

  const update = () => {
    for (const fd of def.fields) form.querySelector(`[data-key="${fd.key}"]`).hidden = !shown(fd, v);
    const vis = Object.fromEntries(def.fields.filter((fd) => shown(fd, v)).map((fd) => [fd.key, v[fd.key]]));
    let r;
    try { r = def.compute(vis); } catch (e) {
      if (!(e instanceof InputError)) console.error('kit compute failed', t.id, e);
      out.replaceChildren(h(`<p class="err" role="alert">${esc(e instanceof InputError ? e.message : 'Something went wrong with this calculation. Check the numbers and try again.')}</p>`));
      return;
    }
    out.replaceChildren(resultEl(r));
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
