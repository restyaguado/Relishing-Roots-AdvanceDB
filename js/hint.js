const KEY = 'rr.nav-hint';
const REMEMBER = 'rr.remember';
const TAB = 'rr.tab';
const EMPTY = { name: '', admin: false };

export function readHint() {
  try {
    const hint = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!hint?.name) return EMPTY;
    if (hint.tab && !sessionStorage.getItem(TAB)) return EMPTY;
    return hint;
  } catch { return EMPTY; }
}

export function writeHint(hint) {
  try {
    if (!hint.name) { localStorage.removeItem(KEY); return; }
    const tab = localStorage.getItem(REMEMBER) === '0';
    if (tab) sessionStorage.setItem(TAB, '1');
    localStorage.setItem(KEY, JSON.stringify({ ...hint, tab }));
  } catch {}
}

export const clearHint = () => writeHint(EMPTY);
export const setRemember = on => { try { localStorage.setItem(REMEMBER, on ? '1' : '0'); } catch {} };
