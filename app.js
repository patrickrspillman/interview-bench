'use strict';
{
/* ---------- Storage ----------
   Everything lives in one record on the phone. Nothing is sent anywhere. */
const KEY = 'interview-bench-v1';
const fresh = () => ({ v: 1, target: 'all', off: [], cards: {}, topics: {}, answers: [], drafts: {}, sessions: [], labs: {}, goal: 4, live: null, backup: 0, pack: null });
const preview = window !== window.top; // shown inside another page, where saving and backups can't be relied on
let storageOk = true;
const valid = d => d && typeof d === 'object' && d.v === 1 && Array.isArray(d.answers) && Array.isArray(d.sessions) && Array.isArray(d.off) && d.cards && d.topics && d.drafts && d.labs;
let db = fresh();
try { const d = JSON.parse(localStorage.getItem(KEY)); if (valid(d)) db = Object.assign(fresh(), d); } catch { storageOk = false; }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); storageOk = true; } catch { storageOk = false; } return storageOk; };
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

/* ---------- Small helpers ---------- */
const $ = id => document.getElementById(id);
const h = (tag, props, ...kids) => {
  const e = document.createElement(tag);
  for (const k in props || {}) {
    const v = props[k];
    if (v === undefined || v === false || v === null) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'text') e.textContent = v;
    else if (k === 'cls') e.className = v;
    else if (k in e && k !== 'list' && k !== 'style') e[k] = v;
    else e.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) e.append(c);
  return e;
};
const btn = (label, cls, onclick, extra) => h('button', { type: 'button', cls, text: label, onclick, ...extra });
const DAY = 864e5, now = () => Date.now();
const dayStart = (t = now()) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const weekStart = () => { const d = new Date(dayStart()); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.getTime(); };
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const sig = x => String(+x.toPrecision(3));
const byId = Object.fromEntries(BANK.map(q => [q.id, q]));

/* ---------- Private questions ----------
   Questions about the owner's own projects are never part of the app's files. They are loaded from a
   file into this phone's storage, because anyone with the app's address can read what it ships with. */
const readPack = text => {
  try {
    const p = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
    if (p.pack !== 'interview-bench' || !Array.isArray(p.questions)) return null;
    const str = x => typeof x === 'string' && x.length > 0, strs = (a, n) => Array.isArray(a) && a.length >= n && a.every(str);
    const ok = p.questions.filter(q => q && str(q.id) && q.id.startsWith('projects-') && str(q.q) && [1, 2, 3].includes(q.level) &&
      (q.type === 'mc' ? strs(q.opts, 4) && q.opts.length === 4 && str(q.why) : q.type === 'flash' ? str(q.answer) : q.type === 'long' && strs(q.points, 1)));
    return ok.length ? { name: String(p.name || 'Your projects'), questions: ok } : null;
  } catch { return null; }
};
const usePack = () => {
  for (let i = BANK.length - 1; i >= 0; i--) if (BANK[i].topic === 'projects') { delete byId[BANK[i].id]; BANK.splice(i, 1); }
  delete TOPICS.projects;
  if (!db.pack) return;
  TOPICS.projects = 'Your projects';
  for (const q of db.pack.questions) { const x = { ...q, topic: 'projects' }; BANK.push(x); byId[x.id] = x; }
};
usePack();
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
let toastTimer;
const toast = t => { $('toast').textContent = t; $('toast').className = 'on'; clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').className = '', 3200); };
const copy = async text => {
  try { await navigator.clipboard.writeText(text); return true; } catch {}
  const t = h('textarea', { value: text, readOnly: true }); document.body.append(t); t.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch {} t.remove(); return ok;
};

/* ---------- Choosing questions ----------
   Each question sits in a box from 0 to 5. A right answer moves it up and delays its return; a miss sends it back. */
const GAPS = [0, 1, 3, 7, 16, 35];
const strength = t => { const s = db.topics[t]; return s && s.n >= 3 ? s.s : .5; };
const weight = q => {
  const c = db.cards[q.id], base = (TARGETS[db.target].w[q.topic] ?? 2) * (1.5 - strength(q.topic));
  if (!c) return base;
  const late = (now() - c.due) / DAY;
  return base * (late >= 0 ? (c.box <= 1 ? 3 : 1.6) : .06);
};
const draw = (pool, n, avoid = [], all) => {
  let left = pool.filter(q => (all || !db.off.includes(q.topic)) && !avoid.includes(q.id)); const out = [];
  while (out.length < n && left.length) {
    // each repeat of a topic makes the next one less likely, so sets stay mixed
    const w = left.map(q => weight(q) / (1 + out.filter(o => o.topic === q.topic).length));
    let r = Math.random() * w.reduce((a, b) => a + b, 0), i = 0;
    while (i < w.length - 1 && (r -= w[i]) > 0) i++;
    out.push(left[i]); left = left.filter((_, j) => j !== i);
  }
  return out;
};
// Freeze a question's numbers and option order so a closed app resumes on the same thing.
const freeze = q => {
  const i = { id: q.id, type: q.type };
  if (q.type === 'num') Object.assign(i, q.make());
  if (q.type === 'mc') i.order = shuffle([0, 1, 2, 3]);
  return i;
};
const record = (q, score) => {
  const c = db.cards[q.id] || { box: 0, due: 0 };
  c.box = score >= .75 ? Math.min(5, c.box + 1) : score >= .4 ? Math.max(1, c.box) : 0;
  c.due = dayStart() + GAPS[c.box] * DAY; db.cards[q.id] = c;
  mark(q.topic, score);
};
const mark = (topic, score) => { const t = db.topics[topic] || { n: 0, s: .5 }; t.n++; t.s += (score - t.s) / Math.min(t.n, 12); db.topics[topic] = t; };

/* ---------- Sessions ---------- */
const MODES = {
  chill: { name: 'Chill drill', time: 'Any time', text: 'No clock and no score. Stop whenever you like.' },
  quick: { name: 'Quick set', time: '5 min', text: 'Seven short questions, weakest topics first.' },
  climb: { name: 'Step up', time: '10 min', text: 'Start easy. Questions get harder as you get them right.' },
  focus: { name: 'Focus session', time: '25 min', text: 'A warm-up, a hard problem and one written answer.' },
  lab: { name: 'Debug lab', time: '10 min', text: 'Something is broken. Find out why.' }
};
const short = q => q.type !== 'long';
const start = mode => {
  if (mode === 'lab') return go('labs');
  if (mode === 'climb') return go('climb');
  let items;
  if (mode === 'chill') items = draw(BANK.filter(short), 1);
  if (mode === 'quick') items = draw(BANK.filter(q => q.type === 'mc' || q.type === 'num'), 7);
  if (mode === 'focus') {
    const warm = draw(BANK.filter(q => short(q) && q.level < 3), 6);
    const hard = draw(BANK.filter(q => q.level === 3), 2, warm.map(q => q.id));
    items = [...warm, ...hard, ...draw(BANK.filter(q => !short(q)), 1)];
  }
  if (!items.length) return toast('No topics are switched on. Turn one on under Progress.');
  db.live = { mode, items: items.map(freeze), i: 0, results: [], left: mode === 'quick' ? 300 : mode === 'focus' ? 1500 : 0, at: now() };
  save(); go('session');
};
/* Step up: one topic, easy to hard. Two in a row moves up a level, a miss moves down one. */
const STEPS = 10;
const rung = (topic, level, used) => {
  const pool = BANK.filter(q => q.topic === topic && q.type !== 'long' && !used.includes(q.id));
  for (const l of [level, level - 1, level + 1, level - 2, level + 2]) { const [q] = draw(pool.filter(x => x.level === l), 1, [], true); if (q) return q; }
};
const climb = topic => {
  db.live = { mode: 'climb', topic, level: 1, run: 0, top: 1, items: [freeze(rung(topic, 1, []))], i: 0, results: [], left: 0 };
  save(); go('session');
};
const finish = () => {
  const s = db.live; if (!s) return go('home');
  if (s.results.length) db.sessions.push({ mode: s.mode, at: now(), n: s.results.length });
  db.live = null; save(); summary(s);
};

/* The clock only runs while the app is on screen. */
let tick;
const runClock = () => {
  clearInterval(tick); const s = db.live;
  if (!s || !['quick', 'focus'].includes(s.mode)) return;
  tick = setInterval(() => {
    if (document.hidden || page !== 'session' || !db.live) return;
    s.left--; const c = $('clock'); if (c) { c.textContent = time(s.left); c.style.color = s.left < 0 ? 'var(--copper)' : ''; }
    if (s.left === 0) toast('Time is up. Finish at your own pace.');
    if (s.left % 5 === 0) save();
  }, 1000);
};
const time = s => (s < 0 ? '+' : '') + Math.floor(Math.abs(s) / 60) + ':' + String(Math.abs(s) % 60).padStart(2, '0');

/* ---------- Screen frame ---------- */
let page = 'home', arg;
const pages = {};
const go = (p, a) => { page = p; arg = a; clearInterval(tick); draw2(); };
const draw2 = () => {
  document.body.className = page === 'home' ? 'home' : '';
  const inside = ['session', 'lab', 'summary'].includes(page);
  $('tabs').hidden = inside;
  $('tabs').replaceChildren(...[['home', 'Practice'], ['answers', 'Answers'], ['progress', 'Progress']].map(([p, t]) =>
    btn(p === 'answers' && waiting().length ? `${t} (${waiting().length})` : t, '', () => go(p), { 'aria-current': p === page ? 'page' : undefined })));
  $('view').replaceChildren(); $('top').replaceChildren(); $('view').scrollTop = 0;
  pages[page](arg);
};
const title = (t, back) => $('top').append(back ? h('div', { cls: 'bar' }, btn('Back', '', back), h('h1', { text: t, style: 'font-size:24px' })) : h('h1', { text: t }));
const put = (...k) => $('view').append(...k.flat().filter(Boolean));
const waiting = () => db.answers.filter(a => !a.grade);

/* ---------- Home ---------- */
pages.home = () => {
  title('How long have you got?');
  const sel = h('select', { id: 'target', onchange: e => { db.target = e.target.value; save(); } }, Object.entries(TARGETS).map(([k, t]) => h('option', { value: k, text: t.name })));
  sel.value = db.target;
  put(h('div', { cls: 'board' },
    h('div', { cls: 'aim' }, h('label', { htmlFor: 'target', text: 'Practice for' }), sel),
    h('ul', { cls: 'parts' }, Object.entries(MODES).map(([k, m]) => h('li', {}, h('button', { type: 'button', onclick: () => {
      if (db.live && db.live.mode !== k && k !== 'lab' && k !== 'climb') { db.live = null; }
      if (db.live && db.live.mode === k) return go('session');
      start(k);
    } }, h('div', {}, h('b', { text: m.name }), h('span', { text: db.live && db.live.mode === k ? 'Continue where you stopped.' : m.text })), h('i', { text: m.time })))))));
  const w = waiting().length, done = week();
  put(h('h2', { text: w ? `${plural(w, 'answer')} ready to grade` : 'Written answers' }),
    h('p', { cls: 'dim', text: w ? 'They are saved on this phone. Send them to Claude when you have wifi.' : 'Longer answers are saved here until you have wifi, then Claude can grade them.' }),
    w ? btn('Grade my answers', 'main', () => go('answers')) : btn('Write an answer', 'alt', () => go('write')));
  put(h('h2', { text: 'This week' }), pads(done), h('p', { cls: 'dim', text: done >= db.goal ? 'Goal met. Anything more is a bonus.' : `${plural(db.goal - done, 'session')} to go. Any mode counts.` }));
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (preview) put(h('div', { cls: 'note' }, h('p', { text: 'This is a preview. Progress and answers may not be kept here.' })));
  else if (!storageOk) put(h('div', { cls: 'note' }, h('p', { text: 'This page can’t save here, so your progress will be lost when you close it. Install the app to your Home Screen to keep it.' })));
  else if (!installed && /iPhone|iPad/.test(navigator.userAgent)) put(h('div', { cls: 'note' }, h('p', { text: 'Before you start: in Safari, tap Share, then Add to Home Screen. Open the app from there, because progress made in Safari does not carry over.' })));
};
const week = () => db.sessions.filter(s => s.at >= weekStart()).length;
const pads = n => h('div', { cls: 'pads', role: 'img', 'aria-label': `${n} of ${db.goal} sessions this week` }, Array.from({ length: db.goal }, (_, i) => h('i', { cls: i < n ? 'on' : '' })));

/* ---------- Question session ---------- */
pages.session = () => {
  const s = db.live; if (!s) return go('home');
  const it = s.items[s.i], q = byId[it.id];
  if (!q) { s.items.splice(s.i, 1); if (!s.items[s.i]) return finish(); save(); return draw2(); }
  const chill = s.mode === 'chill', up = s.mode === 'climb', total = up ? STEPS : s.items.length;
  $('top').append(h('div', { cls: 'bar' }, btn(chill ? 'Done' : 'Stop', '', () => s.results.length ? finish() : (db.live = null, save(), go('home'))),
    chill ? h('div', { cls: 'trace' }) : h('div', { cls: 'trace', role: 'img', 'aria-label': `Question ${s.i + 1} of ${total}` },
      Array.from({ length: total }).flatMap((_, i) => [i ? h('s', { cls: i <= s.i ? 'on' : '' }) : null, h('u', { cls: i < s.i ? 'on' : i === s.i ? 'now' : '' })])),
    chill ? null : up ? h('span', { cls: 'clock', text: LEVELS[s.level] }) : h('span', { cls: 'clock', id: 'clock', text: time(s.left) })));
  if (q.type !== 'long') put(h('div', { cls: 'meta', text: TOPICS[q.topic] + (q.level === 3 ? ', hard' : '') }), h('div', { cls: 'q', text: it.q || q.q }), it.code || q.code ? h('pre', { text: it.code || q.code }) : null);
  kinds[q.type](q, it, s); runClock();
};
const next = (q, s, score) => {
  if (q.type !== 'long') record(q, score);
  s.results.push({ id: q.id, score }); s.i++;
  if (s.mode === 'chill') {
    const [n] = draw(BANK.filter(short), 1, s.items.slice(-25).map(i => i.id));
    if (!n) return finish(); s.items.push(freeze(n));
  }
  if (s.mode === 'climb' && s.i < STEPS) {
    s.run = score >= .75 ? s.run + 1 : 0;
    if (s.run === 2 && s.level < 3) { s.level++; s.run = 0; toast(`Moving up to ${LEVELS[s.level].toLowerCase()}.`); } else if (score < .4 && s.level > 1) s.level--;
    s.top = Math.max(s.top, s.level);
    const n = rung(s.topic, s.level, s.items.map(i => i.id)); if (n) s.items.push(freeze(n));
  }
  if (s.i >= s.items.length) return finish();
  save(); draw2();
};
const hint = (q, it, chill) => {
  if (!q.hint) return null;
  const box = h('div'), show = () => { it.hinted = true; save(); box.replaceChildren(h('div', { cls: 'why' }, h('p', { text: q.hint, style: 'margin:0' }))); };
  box.append(btn(chill ? 'Show a hint' : 'Show a hint (half credit)', 'text', show)); if (it.hinted) show(); return box;
};
const verdict = (ok, head, why) => h('div', { cls: 'why ' + (ok ? 'y' : 'n'), role: 'status' }, h('b', { text: head }), h('p', { text: why }));
const LEVELS = ['', 'Easy', 'Medium', 'Hard'];
const kinds = {
  mc(q, it, s) {
    const chill = s.mode === 'chill', foot = h('div'), hb = hint(q, it, chill);
    const opts = it.order.map(o => btn(q.opts[o], 'opt', () => answer(o)));
    const answer = o => {
      it.said = o; save();
      const ok = o === 0; if (hb) hb.remove();
      opts.forEach((b, i) => { b.disabled = true; const k = it.order[i];
        if (k === 0) { b.classList.add('right'); b.prepend(h('em', { text: 'Correct' })); }
        else if (k === o) { b.classList.add('wrong'); b.prepend(h('em', { text: 'Your pick' })); } });
      const nb = btn('Next', 'main', () => next(q, s, ok ? (it.hinted && !chill ? .5 : 1) : 0));
      foot.replaceChildren(verdict(ok, ok ? 'That’s right' : 'Not this one', q.why), nb); nb.scrollIntoView({ block: 'nearest' });
    };
    put(opts, hb, foot); if (it.said !== undefined) answer(it.said);
  },
  num(q, it, s) {
    const chill = s.mode === 'chill', foot = h('div'), hb = hint(q, it, chill);
    const inp = h('input', { type: 'text', id: 'num', inputMode: it.ans < 0 ? 'text' : 'decimal', autocomplete: 'off', 'aria-label': 'Your answer', value: it.text || '' });
    const check = btn('Check', 'main', () => go2()), skip = btn('Show the answer', 'text', () => go2(true));
    const go2 = give => {
      const v = parseFloat(inp.value.replace(/[−–]/g, '-').replace(/,(?=\d{3}\b)/g, '').replace(',', '.'));
      if (!give && !isFinite(v)) return toast('Type a number first.');
      const tol = q.exact ? 1e-6 : Math.max(Math.abs(it.ans) * .03, 1e-9), ok = !give && Math.abs(v - it.ans) <= tol;
      it.text = inp.value; it.done = give ? 'give' : 'said'; save();
      inp.disabled = true; check.remove(); skip.remove(); if (hb) hb.remove();
      const nb = btn('Next', 'main', () => next(q, s, ok ? (it.hinted && !chill ? .5 : 1) : 0));
      foot.replaceChildren(verdict(ok, `${ok ? 'That’s right: ' : 'The answer is '}${q.exact ? it.ans : sig(it.ans)}${it.unit ? ' ' + it.unit : ''}`, it.why), nb); nb.scrollIntoView({ block: 'nearest' });
    };
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') go2(); });
    put(h('div', { cls: 'field' }, inp, it.unit ? h('b', { text: it.unit }) : null), h('p', { cls: 'dim small', text: q.exact ? 'This one needs the exact number.' : 'Within 3% counts as correct.' }), check, hb, skip, foot);
    if (it.done) go2(it.done === 'give');
  },
  flash(q, it, s) {
    const foot = h('div'), show = btn('Show an answer', 'main', () => reveal());
    const reveal = () => { it.open = true; save(); show.remove(); tip.remove();
      foot.replaceChildren(h('div', { cls: 'why' }, h('p', { text: q.answer, style: 'margin:0' })), h('p', { text: 'How close were you?' }),
        h('div', { cls: 'row' }, btn('Missed it', 'alt', () => next(q, s, 0)), btn('Partly', 'alt', () => next(q, s, .5)), btn('Got it', 'alt', () => next(q, s, 1)))); };
    const tip = h('p', { cls: 'dim', text: 'Say your answer out loud, then compare.' });
    put(tip, show, foot); if (it.open) reveal();
  },
  long(q, it, s) { editor(q, () => next(q, s, null), 'Save and finish', () => next(q, s, null)); }
};

/* ---------- Writing an answer ---------- */
const editor = (q, done, label, skip) => {
  const ta = h('textarea', { id: 'answer', value: db.drafts[q.id] || '', placeholder: 'Type, or use the microphone on the keyboard.' });
  const count = h('p', { cls: 'dim small' }), words = () => ta.value.trim() ? ta.value.trim().split(/\s+/).length : 0;
  const upd = () => { count.textContent = `${plural(words(), 'word')}. Your draft is ${storageOk ? 'saved as you type' : 'not being saved'}.`; };
  ta.addEventListener('input', () => { db.drafts[q.id] = ta.value; save(); upd(); });
  put(h('div', { cls: 'meta', text: TOPICS[q.topic] + ', written answer' }), h('div', { cls: 'q', text: q.q }), h('label', { htmlFor: 'answer', text: 'Your answer' }), ta, count,
    btn(label, 'main', () => {
      if (words() < 5) return toast('Write at least a sentence first.');
      db.answers.push({ id: now().toString(36) + Math.random().toString(36).slice(2, 5), qid: q.id, topic: q.topic, q: q.q, points: q.points, facts: q.facts, text: ta.value.trim(), at: now() });
      delete db.drafts[q.id];
      if (!save()) toast('This could not be saved. Copy your answer before closing.'); else toast('Saved. It is ready to grade.');
      done();
    }), skip ? btn('Skip this one', 'text', skip) : null);
  upd();
};
pages.climb = () => {
  title('Step up', () => go('home'));
  put(h('p', { cls: 'dim', text: `Pick one topic. You get ${STEPS} questions, starting easy. Two right in a row moves you up, and a miss moves you back down.` }),
    h('ul', { cls: 'list' }, Object.entries(TOPICS).filter(([k]) => k !== 'behavioral' && BANK.filter(q => q.topic === k && q.type !== 'long').length >= STEPS).map(([k, t]) => h('li', {}, h('button', { type: 'button', cls: 'item', onclick: () => climb(k) },
      h('b', { text: t }), h('div', { cls: 'dim small', text: db.topics[k] && db.topics[k].n >= 3 ? `${Math.round(db.topics[k].s * 100)}% lately` : 'Not enough answers yet' }))))));
};
pages.write = id => {
  title('Write an answer', () => go('answers'));
  if (id) return editor(byId[id], () => go('answers'), 'Save for grading');
  put(h('p', { cls: 'dim', text: 'Pick a question. Aim for what you would say in two or three minutes.' }),
    h('ul', { cls: 'list' }, BANK.filter(q => q.type === 'long').map(q => h('li', {}, h('button', { type: 'button', cls: 'item', onclick: () => go('write', q.id) },
      h('div', { text: q.q }), h('span', { cls: 'dim small', text: TOPICS[q.topic] + (db.drafts[q.id] ? ', draft started' : '') }))))));
};

/* ---------- Session summary ---------- */
let ended;
const summary = s => { ended = s; go('summary'); };
pages.summary = () => {
  const s = ended; title('Session done');
  const scored = s.results.filter(r => r.score !== null), good = scored.filter(r => r.score >= .75).length;
  const missed = scored.filter(r => r.score < .75).map(r => byId[r.id]);
  if (s.mode === 'chill') put(h('p', { cls: 'big', text: plural(s.results.length, 'question') }), h('p', { cls: 'dim', text: 'No score kept. Anything you missed will come around again.' }));
  else if (!s.results.length) put(h('p', { text: 'Nothing answered this time.' }));
  else put(h('p', { cls: 'big', text: `${good} of ${scored.length}` }), h('p', { cls: 'dim', text: 'answered correctly without a hint' }), s.mode === 'climb' ? h('p', { text: `You reached the ${LEVELS[s.top].toLowerCase()} level in ${TOPICS[s.topic]}.` }) : null);
  if (s.mode !== 'chill' && missed.length) {
    const tally = {}; missed.forEach(q => tally[q.topic] = (tally[q.topic] || 0) + 1);
    const worst = Object.entries(tally).sort((a, b) => b[1] - a[1])[0][0];
    put(h('div', { cls: 'note' }, h('p', { text: `Takeaway: ${TOPICS[worst]} needs the most work from this set, so it will show up more often.` })));
    put(h('h2', { text: 'Worth another look' }), h('ul', { cls: 'list' }, missed.map(q => {
      const it = s.items.find(i => i.id === q.id);
      return h('li', {}, h('b', { text: it.q || q.q }), h('div', { cls: 'dim', text: q.type === 'mc' ? `${q.opts[0]}. ${q.why}` : q.type === 'num' ? `${q.exact ? it.ans : sig(it.ans)}${it.unit ? ' ' + it.unit : ''}. ${it.why}` : q.answer }));
    })));
  } else if (s.mode !== 'chill' && scored.length) put(h('div', { cls: 'note' }, h('p', { text: 'Takeaway: nothing missed. Try a focus session or a debug lab for something harder.' })));
  put(h('div', { cls: 'stack' }, btn('Finish', 'main', () => go('home')), btn('Go again', 'alt', () => s.mode === 'climb' ? climb(s.topic) : start(s.mode), { style: 'width:100%' })));
};

/* ---------- Debug lab ---------- */
pages.labs = () => {
  title('Debug lab', () => go('home'));
  put(h('p', { text: 'Choose what to measure, one check at a time. You score higher for a strong first check, evidence that proves the cause, and few wasted steps.' }),
    h('ul', { cls: 'list' }, LABS.map(l => h('li', {}, h('button', { type: 'button', cls: 'item', onclick: () => {
      if (!(db.live && db.live.mode === 'lab' && db.live.lab === l.id)) db.live = { mode: 'lab', lab: l.id, done: [], checks: shuffle(l.checks.map((_, i) => i)), causes: shuffle([0, 1, 2, 3]), results: [] };
      save(); go('lab');
    } }, h('b', { text: l.title }), h('div', { cls: 'dim small', text: db.live && db.live.lab === l.id ? 'In progress' : db.labs[l.id] ? `Best score ${db.labs[l.id]} of 100` : `About ${l.minutes} minutes` }))))));
};
const labScore = (l, s) => {
  const c = s.done.map(i => l.checks[i]), keys = l.checks.filter(x => x.key).length;
  const parts = { cause: s.said === 0 ? 40 : 0, first: c[0] && c[0].first ? 20 : 0, proof: Math.round(25 * c.filter(x => x.key).length / keys), waste: c.length ? Math.max(0, 15 - 8 * c.filter(x => x.waste).length) : 0 };
  return { ...parts, total: parts.cause + parts.first + parts.proof + parts.waste };
};
pages.lab = () => {
  const s = db.live; if (!s || s.mode !== 'lab') return go('labs');
  const l = LABS.find(x => x.id === s.lab);
  $('top').append(h('div', { cls: 'bar' }, btn('Leave', '', () => go('labs')), h('div', { style: 'flex:1' }), h('span', { cls: 'clock', text: plural(s.done.length, 'check') })));
  put(h('h2', { text: l.title }), h('p', { text: l.story }));
  if (s.done.length) put(h('h2', { text: 'What you know' }), s.done.map(i => h('div', { cls: 'finding' }, h('b', { text: l.checks[i].t }), h('span', { text: l.checks[i].r }))));
  if (s.naming) {
    put(h('h2', { text: 'What is the root cause?' }), s.causes.map(c => btn(l.causes[c], 'opt', () => {
      s.said = c; const sc = labScore(l, s);
      mark(l.topic, sc.total / 100); db.labs[l.id] = Math.max(db.labs[l.id] || 0, sc.total);
      db.sessions.push({ mode: 'lab', at: now(), n: s.done.length }); db.live = null; save(); go('verdict', { l, s, sc });
    })), btn('Go back to testing', 'text', () => { s.naming = false; save(); draw2(); }));
  } else {
    const left = s.checks.filter(i => !s.done.includes(i));
    if (left.length) put(h('h2', { text: s.done.length ? 'What next?' : 'What do you check first?' }), left.map(i => btn(l.checks[i].t, 'check', () => { s.done.push(i); save(); draw2(); const f = document.querySelectorAll('.finding'); f[f.length - 1].scrollIntoView({ block: 'center' }); })));
    put(btn('Name the root cause', 'main', () => { s.naming = true; save(); draw2(); $('view').scrollTop = $('view').scrollHeight; }, { disabled: !s.done.length }));
  }
};
pages.verdict = ({ l, s, sc }) => {
  title(l.title, () => go('labs'));
  put(h('p', { cls: 'big', text: `${sc.total} of 100` }), verdict(s.said === 0, s.said === 0 ? 'You found it' : `The cause: ${l.causes[0]}`, l.why),
    h('ul', { cls: 'list' }, [['Right cause', sc.cause, 40], ['Strong first check', sc.first, 20], ['Evidence that proves it', sc.proof, 25], ['Few wasted steps', sc.waste, 15]].map(([t, a, b]) => h('li', { style: 'display:flex;justify-content:space-between' }, h('span', { text: t }), h('b', { text: `${a} of ${b}` })))));
  const miss = l.checks.filter((c, i) => c.key && !s.done.includes(i));
  if (miss.length) put(h('h2', { text: 'Checks that would have helped' }), miss.map(c => h('div', { cls: 'finding' }, h('b', { text: c.t }), h('span', { text: c.r }))));
  put(h('div', { cls: 'stack', style: 'margin-top:20px' }, btn('Finish', 'main', () => go('home')), btn('Try another', 'alt', () => go('labs'), { style: 'width:100%' })));
};

/* ---------- Answers and grading ---------- */
const gradePrompt = list => `Please grade my interview practice answers. I am a computer engineer preparing for hardware, embedded and semiconductor roles.

Grade each answer from 1 to 5, where 3 would pass a typical interview and 5 is outstanding. Judge it against its scoring points, and check the technical facts. Be direct and specific.

Reply with a short overall comment, then one JSON code block I can paste back into my app. Use this exact shape and keep each id unchanged:
[{"id": "...", "score": 3, "strength": "one sentence", "gap": "one sentence", "better": "a stronger version in 3 to 6 sentences"}]

In "better", use only facts from my answer or my notes. Where a detail is missing, say what I should add instead of inventing it.${list.some(a => a.topic === 'projects') ? ' Where I give facts from my notes, flag any claim in my answer that goes beyond them, and flag anything that sounds confidential, such as an employer, program or exact process.' : ''}

${list.map((a, i) => `--- Answer ${i + 1} ---\nid: ${a.id}\nQuestion: ${a.q}\nScoring points: ${a.points.join('; ')}\n${a.facts ? `Facts from my own notes: ${a.facts}\n` : ''}My answer:\n${a.text}`).join('\n\n')}`;
const parseGrades = text => {
  const t = text.replace(/[\u201c\u201d]/g, '"'); let bad;
  for (const src of [text, t]) for (let i = src.indexOf('['); i >= 0; i = src.indexOf('[', i + 1)) for (let j = src.lastIndexOf(']'); j > i; j = src.lastIndexOf(']', j - 1)) {
    try { const a = JSON.parse(src.slice(i, j + 1)); if (Array.isArray(a) && a.length && a.every(x => x && typeof x === 'object' && x.id)) return a; } catch (e) { bad = e; }
  }
  return null;
};
pages.answers = () => {
  title('Answers'); const w = waiting(), g = db.answers.filter(a => a.grade).sort((a, b) => b.gradedAt - a.gradedAt);
  if (w.length) {
    put(h('h2', { text: `${plural(w.length, 'answer')} ready to grade` }),
      h('ol', { style: 'padding-left:22px;margin:0 0 14px' }, h('li', { text: 'Copy the answers.' }), h('li', { text: 'Paste them into a Claude chat when you have wifi.' }), h('li', { text: 'Copy Claude’s reply and paste it below.' })),
      btn(`Copy ${plural(w.length, 'answer')}`, 'main', async () => toast(await copy(gradePrompt(w)) ? 'Copied. Paste it into a Claude chat.' : 'Copying was blocked. Try again from the Home Screen app.')));
    const ta = h('textarea', { id: 'grades', style: 'min-height:96px', placeholder: 'Paste Claude’s whole reply here' });
    put(h('p', { style: 'margin:18px 0 4px' }, h('label', { htmlFor: 'grades', text: 'Claude’s reply' })), ta, btn('Save the grades', 'alt', () => {
      const a = parseGrades(ta.value); if (!a) return toast('No grades found. Copy Claude’s whole reply, including the code block.');
      let n = 0; for (const x of a) {
        const m = db.answers.find(y => y.id === String(x.id) && !y.grade), sc = Math.round(Number(x.score));
        if (!m || !(sc >= 1 && sc <= 5)) continue;
        m.grade = { score: sc, strength: String(x.strength || ''), gap: String(x.gap || ''), better: String(x.better || '') }; m.gradedAt = now(); mark(m.topic, (sc - 1) / 4); n++;
      }
      if (!n) return toast('Those grades don’t match any waiting answer.');
      save(); draw2(); toast(`${plural(n, 'grade')} saved.`);
    }, { style: 'width:100%;margin-top:10px' }), h('h2', { text: 'Waiting' }), list(w));
  } else put(h('p', { text: g.length ? 'Everything is graded.' : 'No written answers yet. Write one here, or finish a focus session.' }));
  put(btn('Write an answer', w.length ? 'alt' : 'main', () => go('write'), { style: 'width:100%' }));
  if (g.length) put(h('h2', { text: 'Graded' }), list(g));
};
const list = a => h('ul', { cls: 'list' }, a.map(x => h('li', {}, h('button', { type: 'button', cls: 'item', onclick: () => go('answer', x.id) }, h('div', { text: x.q }),
  h('span', { cls: 'dim small', text: `${new Date(x.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}${x.grade ? `, ${x.grade.score} of 5` : ''}` })))));
pages.answer = id => {
  const a = db.answers.find(x => x.id === id); if (!a) return go('answers');
  title('Your answer', () => go('answers'));
  put(h('div', { cls: 'meta', text: TOPICS[a.topic] || 'Your projects' }), h('div', { cls: 'q', text: a.q }));
  if (a.grade) put(h('p', { cls: 'big', text: `${a.grade.score} of 5` }), [['What worked', a.grade.strength], ['Biggest gap', a.grade.gap], ['A stronger version', a.grade.better]].filter(x => x[1]).flatMap(([t, b]) => [h('h2', { text: t }), h('p', { text: b, style: 'white-space:pre-wrap' })]), h('h2', { text: 'What you wrote' }));
  put(h('p', { text: a.text, style: 'white-space:pre-wrap' }));
  put(h('h2', { text: 'Scoring points' }), h('ul', { style: 'padding-left:22px' }, a.points.map(p => h('li', { text: p }))));
  const q = byId[a.qid]; let sure = false;
  put(h('div', { cls: 'stack' }, a.grade ? (q ? btn('Answer it again', 'main', () => go('write', q.id)) : null) : btn('Edit this answer', 'main', () => { if (!q) return; db.drafts[q.id] = a.text; db.answers = db.answers.filter(x => x !== a); save(); go('write', q.id); }),
    btn('Delete', 'text', e => { if (!sure) { sure = true; e.target.textContent = 'Tap again to delete for good'; return; } db.answers = db.answers.filter(x => x !== a); save(); go('answers'); })));
};

/* ---------- Progress and settings ---------- */
pages.progress = () => {
  title('Progress'); const done = week();
  put(h('h2', { text: `${done} of ${db.goal} sessions this week` }), pads(done),
    h('div', { cls: 'aim', style: 'color:inherit' }, h('label', { htmlFor: 'goal', text: 'Weekly goal' }), (() => { const s = h('select', { id: 'goal', style: 'background:var(--bg);color:inherit;border-color:var(--dim)', onchange: e => { db.goal = +e.target.value; save(); draw2(); } }, [2, 3, 4, 5, 6, 7].map(n => h('option', { value: n, text: `${n} sessions` }))); s.value = db.goal; return s; })()));
  put(h('h2', { text: 'Your project questions' }), h('p', { cls: 'dim', text: db.pack ? `${plural(db.pack.questions.length, 'question')} loaded. They stay on this phone.` : 'Load private questions about your own work. They stay on this phone and are not part of the app’s web page.' }),
    btn(db.pack ? 'Replace or remove' : 'Load my questions', 'alt', () => go('pack')));
  put(h('h2', { text: 'Topics' }), Object.entries(TOPICS).map(([k, t]) => { const x = db.topics[k], ok = x && x.n >= 3;
    return h('div', { cls: 'meter' }, h('span', { text: t }), h('span', { cls: 'dim', text: ok ? Math.round(x.s * 100) + '%' : 'Not enough yet' }), h('div', {}, h('i', { style: `width:${ok ? Math.round(x.s * 100) : 0}%` }))); }),
    h('p', { cls: 'dim small', text: 'Recent results count most. Low topics come up more often.' }));
  put(h('h2', { text: 'Include these topics' }), Object.entries(TOPICS).map(([k, t]) => h('label', { cls: 'tick' }, h('input', { type: 'checkbox', id: 'on-' + k, checked: !db.off.includes(k), onchange: e => { db.off = e.target.checked ? db.off.filter(x => x !== k) : [...db.off, k]; save(); } }), t)));
  const file = h('input', { type: 'file', id: 'restore', accept: '.json,application/json', tabIndex: -1, onchange: async e => {
    const f = e.target.files[0]; if (!f) return;
    try { const d = JSON.parse(await f.text()); if (!valid(d) || !TARGETS[d.target]) throw 0; pending = Object.assign(fresh(), d); go('restore'); } catch { toast('That is not a backup from this app.'); }
  } });
  if (!preview) put(h('h2', { text: 'Backup' }), h('p', { cls: 'dim', text: `Your answers live only on this phone. ${db.backup ? 'Last backup: ' + new Date(db.backup).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + '.' : 'No backup yet.'}` }),
    h('div', { cls: 'row' }, btn('Save a backup', 'alt', backup), btn('Restore', 'alt', () => file.click())), file);
};
pages.pack = () => {
  title('Your questions', () => go('progress'));
  const load = t => { const p = readPack(t); if (!p) return toast('No questions found. Use the whole file from Claude.'); db.pack = p; usePack(); const ok = save(); go('progress'); toast(ok ? `${plural(p.questions.length, 'question')} loaded.` : 'Loaded, but they could not be saved here.'); };
  const file = h('input', { type: 'file', id: 'packfile', accept: '.json,application/json,text/plain', tabIndex: -1, onchange: async e => { const f = e.target.files[0]; if (f) load(await f.text()); } });
  const ta = h('textarea', { id: 'packtext', style: 'min-height:120px', placeholder: 'Or paste the file’s text here' });
  let sure = false;
  put(btn('Choose the file', 'main', () => file.click()), file, h('p', { style: 'margin:18px 0 4px' }, h('label', { htmlFor: 'packtext', text: 'Paste instead' })), ta, btn('Load pasted text', 'alt', () => load(ta.value), { style: 'width:100%;margin-top:10px' }),
    db.pack ? btn('Remove my questions', 'text', e => { if (!sure) { sure = true; e.target.textContent = 'Tap again to remove them'; return; } db.pack = null; usePack(); if (db.live && db.live.topic === 'projects') db.live = null; save(); go('progress'); }) : null);
};
let pending;
pages.restore = () => {
  title('Restore backup', () => go('progress'));
  put(h('p', { text: `The backup holds ${plural(pending.sessions.length, 'session')} and ${plural(pending.answers.length, 'written answer')}. It will replace the ${plural(db.sessions.length, 'session')} and ${plural(db.answers.length, 'written answer')} on this phone.` }),
    h('div', { cls: 'stack' }, btn('Replace what’s on this phone', 'main', () => { db = pending; usePack(); save(); go('progress'); toast('Backup restored.'); }), btn('Cancel', 'alt', () => go('progress'), { style: 'width:100%' })));
};
const backup = async () => {
  const d = new Date(), name = `interview-bench-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
  const f = new File([JSON.stringify(db)], name, { type: 'application/json' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f] });
    else { const u = URL.createObjectURL(f), a = h('a', { href: u, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 1e4); }
    db.backup = now(); save(); draw2(); toast('Backup made.');
  } catch (e) { if (e.name !== 'AbortError') toast('The backup could not be saved here.'); }
};

addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
go('home');
}
