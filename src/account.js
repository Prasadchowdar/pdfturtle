// Accounts in the browser: header buttons, log in / sign up pages, and syncing saved workflows.
// Everything still works without an account (or without the server); accounts add workflow sync.
import { loadWorkflows, saveWorkflows, onWorkflowsChange } from './workflows.js';
import { go } from './seo.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
// Google's "G" mark, as Google's sign-in branding guidelines require on the button.
const GOOGLE_G = '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };

let current; // undefined = not checked yet, null = signed out
let googleOn = false; // server has Sign in with Google configured
const listeners = [];
export const onUserChange = (fn) => listeners.push(fn);

async function call(path, method = 'GET', body) {
  let res;
  try {
    res = await fetch(`/api/${path}`, { method, credentials: 'same-origin', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  } catch { throw new Error('Accounts need the PDFturtle server, which is not reachable right now.'); }
  let data = {};
  try { data = await res.json(); } catch { /* empty or non-JSON */ }
  if (!res.ok) throw new Error(data.error || (res.status === 404 || res.status >= 500 ? 'Accounts need the PDFturtle server, which is not reachable right now.' : `Request failed (${res.status})`));
  return data;
}

function setUser(user) {
  current = user;
  listeners.forEach((fn) => fn(user));
}

export async function me() {
  if (current !== undefined) return current;
  try {
    const r = await call('auth/me');
    googleOn = r.google === true;
    setUser(r.user ?? null);
  } catch { setUser(null); }
  if (current) await syncWorkflows();
  return current;
}

// Merge server and local workflows (same name + steps counts as one), then store both sides.
async function syncWorkflows() {
  try {
    const remote = (await call('user/workflows')).workflows ?? [];
    const local = loadWorkflows();
    const key = (w) => JSON.stringify([w.name, w.steps]);
    const merged = [...remote, ...local.filter((w) => !remote.some((r) => key(r) === key(w)))];
    saveWorkflows(merged, { silent: true });
    if (merged.length !== remote.length) await call('user/workflows', 'PUT', { workflows: merged });
  } catch (e) { console.warn('Workflow sync failed:', e.message); }
}
onWorkflowsChange(async (list) => {
  if (!current) return;
  try { await call('user/workflows', 'PUT', { workflows: list }); } catch (e) { console.warn('Workflow sync failed:', e.message); }
});

export function accountHeader() {
  const box = h('<div class="acct"></div>');
  const draw = (user) => {
    box.replaceChildren(user
      ? h(`<div class="menu acct-menu"><button class="acct-name" aria-expanded="false" title="${esc(user.email)}" aria-label="Account: ${esc(user.name)}"><span class="avatar">${esc(user.name.slice(0, 1).toUpperCase())}</span><span class="acct-label">${esc(user.name)}</span> ▾</button>
          <div class="drop"><div><span class="dh">${esc(user.name)}<br>${esc(user.email)}</span><a href="/workflows">My workflows</a><a href="#" data-logout>Log out</a></div></div></div>`)
      : h('<div class="acct-btns"><a class="acct-login" href="/login">Log in</a><a class="acct-signup" href="/signup">Sign up</a></div>'));
    box.querySelector('[data-logout]')?.addEventListener('click', (e) => { e.preventDefault(); void logout(); });
  };
  draw(current ?? null);
  onUserChange(draw);
  void me();
  return box;
}

async function logout() {
  try { await call('auth/logout', 'POST', {}); } catch { /* signed out locally anyway */ }
  setUser(null);
  go('/');
}

export function authView(frame, mode) {
  const signup = mode === 'signup';
  // A plain link, not a form: the server redirects to Google, and CSP form-action would block a form's redirect.
  const main = h(`<main class="pick auth"><h1>${signup ? 'Create new account' : 'Login to your account'}</h1>
    <div class="google-box" hidden><a class="google-btn" href="/api/auth/google/start">${GOOGLE_G}<span>Continue with Google</span></a><p class="or">or</p></div>
    <form class="auth-form" novalidate>
      ${signup ? '<label class="opt"><span>Name</span><input name="name" autocomplete="name" required></label>' : ''}
      <label class="opt"><span>Email</span><input name="email" type="email" autocomplete="email" required></label>
      <label class="opt"><span>Password</span><input name="password" type="password" autocomplete="${signup ? 'new-password' : 'current-password'}" minlength="8" required></label>
      <p class="err" hidden></p>
      <button class="bigbtn" type="submit">${signup ? 'Sign up' : 'Log in'}</button>
      <p class="muted">${signup ? 'Already a member? <a href="/login">Log in</a>' : 'Don\'t have an account? <a href="/signup">Create an account</a>'}</p>
    </form></main>`);
  const form = main.querySelector('form'), err = main.querySelector('.err');
  const returned = new URLSearchParams(location.search).get('error'); // from the Google sign-in callback
  if (returned) { err.textContent = returned.slice(0, 200); err.hidden = false; }
  void (async () => { await me(); main.querySelector('.google-box').hidden = !googleOn; })();
  form.onsubmit = async (e) => {
    e.preventDefault();
    err.hidden = true;
    const data = Object.fromEntries(new FormData(form));
    form.querySelector('button').disabled = true;
    try {
      const { user } = await call(signup ? 'auth/signup' : 'auth/login', 'POST', data);
      setUser(user);
      await syncWorkflows();
      go('/');
    } catch (ex) {
      err.textContent = ex.message;
      err.hidden = false;
    } finally {
      form.querySelector('button').disabled = false;
    }
  };
  frame(main);
}
