'use strict';
// randompassword.eu: everything runs locally. No network, no cookies, no storage.
(() => {
  const $ = id => document.getElementById(id);
  const T = JSON.parse($('i18n').textContent);
  const LANG = document.documentElement.lang;
  const fill = (s, o) => s.replace(/\{(\w+)\}/g, (m, k) => (k in o ? o[k] : m));
  const unit = (n, u) => new Intl.NumberFormat(LANG, { style: 'unit', unit: u, unitDisplay: 'long', maximumFractionDigits: 0 }).format(n);

  // Theme: light / dark / auto (follows prefers-color-scheme). Intentionally not persisted.
  const root = document.documentElement;
  document.querySelectorAll('input[name=theme]').forEach(r =>
    r.addEventListener('change', () => { if (r.checked) root.dataset.theme = r.value; }));

  // Uniform integer in [0, n) via rejection sampling (no modulo bias).
  const buf = new Uint32Array(1);
  const randInt = n => {
    const limit = Math.floor(0x100000000 / n) * n;
    do crypto.getRandomValues(buf); while (buf[0] >= limit);
    return buf[0] % n;
  };

  const SETS = {
    upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    lower: 'abcdefghijklmnopqrstuvwxyz',
    digits: '0123456789',
    symbols: '!@#$%^&*()-_=+[]{};:,.<>/?~',
  };
  const AMBIGUOUS = /[Il1O0o|`'";:,.{}[\]()/\\]/g;
  const MIN = 4, MAX = 128;

  const pwOut = $('pw'), meta = $('gen-meta'), err = $('gen-error');
  const len = $('len'), range = $('len-range');
  let current = '';

  const level = bits => bits < 28 ? ['bad', T.levels[0]] : bits < 45 ? ['bad', T.levels[1]] : bits < 60 ? ['warn', T.levels[2]]
    : bits < 80 ? ['ok', T.levels[3]] : ['ok', T.levels[4]];

  function generate() {
    const n = Math.max(MIN, Math.min(MAX, parseInt(len.value, 10) || 12));
    const amb = $('ambiguous').checked;
    const sets = Object.keys(SETS).filter(k => $(k).checked).map(k => amb ? SETS[k].replace(AMBIGUOUS, '') : SETS[k]).filter(Boolean);
    const fail = msg => { err.textContent = msg; err.hidden = false; pwOut.textContent = ''; meta.textContent = ''; current = ''; };
    if (!sets.length) return fail(T.err_none);
    if (n < sets.length) return fail(fill(T.err_len, { n: sets.length }));
    err.hidden = true;
    const pool = sets.join('');
    const chars = sets.map(s => s[randInt(s.length)]);
    while (chars.length < n) chars.push(pool[randInt(pool.length)]);
    for (let i = chars.length - 1; i > 0; i--) { const j = randInt(i + 1); [chars[i], chars[j]] = [chars[j], chars[i]]; }
    current = chars.join('');
    pwOut.textContent = current;
    const bits = Math.round(n * Math.log2(pool.length));
    meta.textContent = fill(T.gen_meta, { bits: unit(bits, 'bit'), level: level(bits)[1], pool: pool.length, len: n });
    meta.dataset.level = level(bits)[0];
  }

  range.addEventListener('input', () => { len.value = range.value; generate(); });
  len.addEventListener('input', () => { range.value = Math.min(64, parseInt(len.value, 10) || 12); generate(); });
  len.addEventListener('change', () => { len.value = Math.max(MIN, Math.min(MAX, parseInt(len.value, 10) || 12)); generate(); });
  ['upper', 'lower', 'digits', 'symbols', 'ambiguous'].forEach(id => $(id).addEventListener('change', generate));
  $('regen').addEventListener('click', generate);

  const flash = (btn, text) => { const t = btn.textContent; btn.textContent = text; setTimeout(() => { btn.textContent = t; }, 1400); };
  $('copy').addEventListener('click', async e => {
    if (!current) return;
    const btn = e.currentTarget;
    try { await navigator.clipboard.writeText(current); flash(btn, T.copied); }
    catch {
      const sel = getSelection(), r = document.createRange();
      r.selectNodeContents(pwOut); sel.removeAllRanges(); sel.addRange(r);
      flash(btn, document.execCommand('copy') ? T.copied : T.copy_fallback);
    }
  });

  // Strength checker
  const COMMON = ['password', '123456', '12345678', 'qwerty', 'abc123', '111111', 'letmein', 'admin', 'welcome', 'iloveyou', 'monkey', 'dragon',
    'football', 'baseball', 'sunshine', 'princess', 'master', 'shadow', 'superman', 'trustno1', 'passw0rd', 'password1', 'qwertyuiop', 'qwertz',
    'azerty', 'asdfgh', 'zxcvbn', '000000', '123123', '654321', 'changeme', 'root', 'toor', 'test', 'guest', 'secret', 'login', 'hello',
    'freedom', 'whatever', 'starwars', 'pokemon', 'computer', 'internet', 'michael', 'jordan', 'hunter', 'charlie', 'killer', 'soccer',
    'ciao', 'amore', 'italia', 'hallo', 'passwort', 'motdepasse', 'contrasena', 'contraseña', 'bonjour', 'soleil',
    'heslo', 'ahoj', 'parol', 'пароль', 'привет', 'йцукен', 'любовь', 'кохання'];
  const fmt = s => s < 1 ? T.instant : s < 60 ? unit(s, 'second') : s < 3600 ? unit(s / 60, 'minute')
    : s < 86400 ? unit(s / 3600, 'hour') : s < 3.15e7 ? unit(s / 86400, 'day') : s < 3.15e9 ? unit(s / 3.15e7, 'year') : T.centuries;

  function analyse(pw) {
    const cls = [/[a-z]/.test(pw), /[A-Z]/.test(pw), /\d/.test(pw), /[^A-Za-z0-9]/.test(pw)];
    let pool = (cls[0] ? 26 : 0) + (cls[1] ? 26 : 0) + (cls[2] ? 10 : 0) + (cls[3] ? 33 : 0);
    if (/[^\x00-\x7f]/.test(pw)) pool += 100;
    const length = [...pw].length;
    let bits = length * Math.log2(Math.max(pool, 1));
    const issues = [];
    const low = pw.toLowerCase().replace(/[@4]/g, 'a').replace(/3/g, 'e').replace(/[1!]/g, 'i').replace(/0/g, 'o').replace(/\$/g, 's');
    const word = COMMON.find(w => low.includes(w));
    if (word) { issues.push(fill(T.issue_common, { w: word })); bits = Math.min(bits, 10 + (length - word.length) * 4); }
    if (/(.)\1{2,}/.test(pw)) { issues.push(T.issue_repeat); bits -= 8; }
    if (/(0123|1234|2345|3456|4567|5678|6789|abcd|bcde|cdef|qwer|wert|asdf|sdfg|zxcv)/i.test(pw)) { issues.push(T.issue_seq); bits -= 10; }
    if (/(19|20)\d{2}/.test(pw)) { issues.push(T.issue_year); bits -= 6; }
    if (length < 12) issues.push(T.issue_short);
    bits = Math.max(0, bits);
    const guesses = 2 ** bits / 2;
    return { bits: Math.round(bits), cls, issues, level: level(bits),
      online: fmt(guesses / (100 / 3600)), slow: fmt(guesses / 1e4), fast: fmt(guesses / 1e10) };
  }

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const input = $('check-input'), result = $('result');

  function check() {
    result.replaceChildren();
    if (!input.value) return;
    const a = analyse(input.value);
    const stats = el('div', 'stats');
    for (const [v, l] of [[a.level[1], fill(T.est, { bits: unit(a.bits, 'bit') })], [a.online, T.online], [a.slow, T.slow], [a.fast, T.fast]]) {
      const s = el('div', 'stat'); s.append(el('b', '', v), el('span', '', l)); stats.append(s);
    }
    stats.firstChild.dataset.level = a.level[0];
    const meter = el('div', 'meter'); meter.setAttribute('role', 'meter');
    meter.setAttribute('aria-label', T.meter); meter.setAttribute('aria-valuemin', '0'); meter.setAttribute('aria-valuemax', '100');
    meter.setAttribute('aria-valuenow', String(Math.min(100, a.bits))); meter.setAttribute('aria-valuetext', a.level[1]);
    const bar = el('span'); bar.style.width = Math.min(100, a.bits) + '%'; bar.dataset.level = a.level[0]; meter.append(bar);
    const tags = el('p', 'tags');
    a.cls.forEach((v, i) => tags.append(el('span', 'tag ' + (v ? 'yes' : 'no'), (v ? '✓ ' : '✗ ') + T.classes[i])));
    let list;
    if (a.issues.length) { list = el('ul', 'issues'); a.issues.forEach(i => list.append(el('li', '', i))); }
    else list = el('p', 'muted', T.no_issues);
    result.append(stats, meter, tags, list);
  }
  input.addEventListener('input', check);
  $('check-form').addEventListener('submit', e => e.preventDefault());

  $('toggle').addEventListener('click', e => {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    e.currentTarget.textContent = show ? T.hide : T.show;
    e.currentTarget.setAttribute('aria-pressed', String(show));
  });
  $('to-check').addEventListener('click', () => {
    if (!current) return;
    input.value = current; check();
    input.scrollIntoView({ behavior: 'smooth', block: 'center' }); input.focus({ preventScroll: true });
  });

  // Non-invasive language hint based only on navigator.languages: no redirect, nothing remembered.
  const pages = Object.fromEntries([...document.querySelectorAll('.lang a[hreflang]')].map(a => [a.hreflang, a]));
  const preferred = (navigator.languages || [navigator.language]).map(l => String(l).toLowerCase().split('-')[0]).find(l => l in pages);
  if (preferred && preferred !== LANG && T.suggest[preferred]) {
    const box = $('suggest'), s = T.suggest[preferred];
    const link = el('a', '', s.text); link.href = pages[preferred].getAttribute('href'); link.lang = preferred; link.hreflang = preferred;
    const close = el('button', 'close', '×'); close.type = 'button'; close.setAttribute('aria-label', s.close); close.lang = preferred;
    close.addEventListener('click', () => { box.hidden = true; });
    box.append(link, close); box.hidden = false;
  }

  generate();
})();
