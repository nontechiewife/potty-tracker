'use strict';
{
const $ = i => document.getElementById(i);
const KEY = 'potty-tracker-v1';
const screens = ['start', 'report', 'alarm', 'sach', 'natija', 'wrap', 'hisaab'];
const lies = ['Jhooth.', 'Yahi 20 minute pehle bola tha', 'Phone bahar bhejo', 'Mummy ko call karun?'];
const SNOOZE = 2 * 60 * 1000;      // "Bas 2 minute" really means two minutes
const SECS_PER_REEL = 33;          // guess behind "reels dekhi"
const HANDLE = '@nontechiewife';

// #demo replays the filmed version: 47:12, fixed numbers, nothing saved.
const demo = location.hash === '#demo';
let demoT = 0;

/* ---------- anonymous counts (GoatCounter): event names only, never names or times ---------- */
// #demo is not counted. Opening the site once with #owner stops counting this browser.
if (location.hash === '#owner') try { localStorage.setItem('skipgc', 't'); } catch (e) {}
if (demo) window.goatcounter = { no_onload: true };
const waiting = [];
const track = name => {
  if (demo) return;
  const g = window.goatcounter;
  if (!g || !g.count) { waiting.push(name); return; }
  try { g.count({ path: name, title: name.replace(/-/g, ' '), event: true }); } catch (e) {}
};
addEventListener('load', () => waiting.splice(0).forEach(track));

/* ---------- saved data ---------- */
const fresh = () => ({ name: 'Patidev', sound: true, run: null, log: [] });
const clean = d => {
  const o = fresh();
  if (!d || typeof d !== 'object') return o;
  if (typeof d.name === 'string' && d.name.trim()) o.name = d.name.trim().slice(0, 12);
  o.sound = d.sound !== false;
  if (d.run && Number.isFinite(d.run.t) && d.run.t <= Date.now()) o.run = { t: d.run.t, n: d.run.n | 0, snooze: d.run.snooze || 0, end: d.run.end || 0 };
  if (Array.isArray(d.log)) o.log = d.log.filter(e => e && Number.isFinite(e.t) && Number.isFinite(e.s) && e.s > 0).map(e => ({ t: e.t, s: e.s }));
  return o;
};
let S = fresh();
const load = () => { try { S = clean(JSON.parse(localStorage.getItem(KEY))); } catch (e) {} };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Your phone didn’t let us save this'); } };
load();

/* ---------- helpers ---------- */
const pad = n => String(n).padStart(2, '0');
const clock = s => s >= 3600 ? Math.floor(s / 3600) + ':' + pad(Math.floor(s / 60) % 60) + ':' + pad(s % 60) : Math.floor(s / 60) + ':' + pad(s % 60);
const mins = s => Math.max(1, Math.round(s / 60));
const span = s => { const m = mins(s); return m < 60 ? m + ' min' : Math.floor(m / 60) + 'h ' + (m % 60) + 'm'; };
const sum = a => a.reduce((x, e) => x + e.s, 0);
const day = t => new Date(t).toDateString();
const reels = s => Math.round(s / SECS_PER_REEL);
const weekLog = () => { const n = new Date(), f = new Date(n.getFullYear(), n.getMonth(), n.getDate() - 6).getTime(); return S.log.filter(e => e.t >= f); };
const elapsed = () => demo ? 47 * 60 + 12 + (demoT ? Math.floor((Date.now() - demoT) / 1000) : 0)
  : S.run ? Math.max(0, Math.floor(((S.run.end || Date.now()) - S.run.t) / 1000)) : 0;

let toastTimer;
const toast = (text, label, fn) => {
  $('ttext').textContent = text;
  $('tbtn').hidden = !fn;
  $('tbtn').textContent = label || '';
  $('tbtn').onclick = () => { $('toast').hidden = true; fn(); };
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 6000);
};

/* ---------- knock knock ---------- */
let ac;
const knock = () => {
  if (demo || !S.sound) return;
  try { navigator.vibrate && navigator.vibrate([120, 90, 120, 90, 240]); } catch (e) {}
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    ac.resume();
    [0, .2, .4, .95, 1.15, 1.35].forEach(d => {
      const t = ac.currentTime + .05 + d, o = ac.createOscillator(), g = ac.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(210, t);
      o.frequency.exponentialRampToValueAtTime(70, t + .09);
      g.gain.setValueAtTime(.9, t);
      g.gain.exponentialRampToValueAtTime(.001, t + .14);
      o.connect(g).connect(ac.destination);
      o.start(t); o.stop(t + .16);
    });
  } catch (e) {}
};

/* ---------- public count: the real number from GoatCounter, up to 4 hours old ---------- */
const publicCount = async () => {
  for (const [path, one, many] of [['timer-started', 'potty timed', 'potties timed'], ['/potty-tracker/', 'visit so far', 'visits so far']]) {
    try {
      const r = await fetch('https://nontechiewife.goatcounter.com/counter/' + encodeURIComponent(path) + '.json?t=' + Math.floor(Date.now() / 6e5));   // new address every 10 minutes, so no stale browser copy
      if (!r.ok) continue;
      const n = parseInt(String((await r.json()).count).replace(/\D/g, ''), 10);
      if (!(n >= 1)) continue;
      $('count').textContent = n.toLocaleString('en-IN') + ' ' + (n === 1 ? one : many);
      $('count').hidden = false;
      return;
    } catch (e) { return; }
  }
};
if (!demo && location.protocol === 'https:' && self === top) publicCount();

/* ---------- screens ---------- */
let last = null, back;
const allowed = id => {
  if (!screens.includes(id)) id = 'start';
  if (demo) return ['start', 'report', 'alarm'].includes(id) ? id : 'start';
  if (id === 'wrap' && !last && weekLog().length < 2) id = 'hisaab';
  if (S.run) return id === 'start' || id === 'natija' ? 'report' : id;
  if (['report', 'alarm', 'sach'].includes(id)) return 'start';
  return id === 'natija' && !last ? 'start' : id;
};
const show = id => {
  clearTimeout(back);
  for (const i of screens) $(i).hidden = i !== id;
  draw[id]();
  scrollTo(0, 0);
};
const go = id => {
  id = allowed(id);
  show(id);
  if (!demo) try { location.hash = id; } catch (e) {}
};
addEventListener('hashchange', () => {
  if (demo) return;
  const h = location.hash.slice(1), id = allowed(h);
  if ($(id).hidden) show(id);
  if (id !== h) try { history.replaceState(null, '', '#' + id); } catch (e) {}
});

const tick = () => {
  const s = elapsed();
  $('time').textContent = clock(s);
  $('time').classList.toggle('lg', s >= 3600);
  if (demo) return;
  const today = S.log.filter(e => day(e.t) === day(Date.now()));
  $('s1').textContent = today.length + 1;
  $('s2').textContent = reels(sum(today) + s);
  $('s3').textContent = today.length;
};

const draw = {
  start() { demoT = 0; $('hb').hidden = demo || !S.log.length; },
  report() {
    if (demo) demoT = demoT || Date.now();
    else if (S.run.end) { S.run.end = 0; save(); }
    $('who').textContent = S.name + ' andar hai';
    tick();
  },
  alarm() {
    const m = Math.floor(elapsed() / 60);
    $('msg').textContent = m < 1 ? 'Abhi abhi gaya hai' : m === 1 ? '1 minute ho gaya' : m + ' minute ho gaye';
    if (demo) demoN = 0;
    else { S.run.snooze = 0; save(); }
    knock();
  },
  sach() {
    if (!S.run.end) { S.run.end = Date.now(); save(); }
    const m = Math.min(600, mins(elapsed()));
    $('len').value = $('len').defaultValue = m;
  },
  natija() {
    const e = last, others = S.log.filter(x => x !== e), m = mins(e.s);
    const record = others.length && others.every(x => x.s < e.s);
    const v = record ? 'New record!' : m < 5 ? 'Speed record!' : m < 15 ? 'Okay, forgiven' : m < 30 ? 'Bathroom or cinema?' : 'Time to pay rent';
    $('verdict').textContent = v;
    $('ntime').textContent = span(e.s);
    $('nsub').textContent = 'About ' + reels(e.s) + (reels(e.s) === 1 ? ' reel' : ' reels') + ' watched';
  },
  wrap() { makeCards(); },
  hisaab() {
    $('hname').textContent = S.name;
    const now = new Date(), days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      days.push({ d, s: sum(S.log.filter(e => day(e.t) === d.toDateString())) });
    }
    const top = Math.max(1, ...days.map(x => x.s));
    $('bars').replaceChildren(...days.map((x, i) => {
      const c = document.createElement('div'), b = document.createElement('i');
      b.style.height = x.s ? Math.max(6, x.s / top * 72) + '%' : '8px';
      b.className = x.s ? (i === 6 ? 'now' : '') : 'z';
      c.append(x.s ? mins(x.s) : '0', b, x.d.toLocaleDateString('en', { weekday: 'short' }));
      return c;
    }));
    const week = weekLog();
    $('week').hidden = week.length < 2;
    $('h1').textContent = week.length ? span(sum(week)) : '0';
    $('h2').textContent = week.length;
    $('h3').textContent = S.log.length ? span(Math.max(...S.log.map(e => e.s))) : '0';
    list();
    $('new').textContent = S.run ? 'Back to timer' : 'Shuru karo';
    $('name').value = S.name;
    $('sound').checked = S.sound;
    $('wipe').textContent = 'Delete everything'; sure = false;
    hint();
  }
};

/* ---------- history list ---------- */
let shown = 15;
const when = t => {
  const d = new Date(t), y = new Date(); y.setDate(y.getDate() - 1);
  const n = day(t) === day(Date.now()) ? 'Today' : day(t) === y.toDateString() ? 'Yesterday' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  return n + ', ' + d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
};
const list = () => {
  const L = [...S.log].sort((a, b) => b.t - a.t);
  $('empty').hidden = L.length > 0;
  $('log').replaceChildren(...L.slice(0, shown).map(e => {
    const li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('span'), x = document.createElement('button');
    b.textContent = span(e.s);
    s.textContent = when(e.t);
    x.className = 'link'; x.textContent = 'Remove'; x.setAttribute('aria-label', 'Remove: ' + when(e.t));
    x.onclick = () => {
      S.log = S.log.filter(z => z !== e); save(); draw.hisaab();
      toast('Removed', 'Undo', () => { S.log.push(e); save(); if (!$('hisaab').hidden) draw.hisaab(); });
    };
    li.append(b, s, x);
    return li;
  }));
  $('all').hidden = L.length <= shown;
};

/* ---------- report cards (1080x1920 story images) ---------- */
let cards = [], batch = 0;
const site = /^https?:$/.test(location.protocol) && !/claude|localhost|127\.0\.0\.1/.test(location.host) ? (location.host + location.pathname).replace(/(index\.html)?$/, '').replace(/\/$/, '') : '';
const persona = m => m < 5 ? 'Speed King' : m < 15 ? 'Model Husband' : m < 30 ? 'Bathroom Philosopher' : m < 45 ? 'King of the Commode' : 'Bathroom Tenant';

// Everything that matters sits between y=230 and y=1660, clear of Instagram's story buttons.
const paint = async o => {
  const c = document.createElement('canvas'), g = c.getContext('2d'), ink = '#2b1038';
  c.width = 1080; c.height = 1920;
  g.fillStyle = o.bg[0]; g.fillRect(0, 0, 1080, 1920);
  g.fillStyle = o.bg[1];
  for (let i = 0; i < 24; i += 2) { g.beginPath(); g.moveTo(540, 900); g.arc(540, 900, 1500, i * Math.PI / 12, (i + 1) * Math.PI / 12); g.fill(); }
  g.textAlign = 'center'; g.lineJoin = 'round'; g.strokeStyle = ink;
  const put = (t, x, y, size, fill, line, max = 940) => {
    do g.font = size + 'px "Bagel Fat One",sans-serif'; while (g.measureText(t).width > max && (size -= 4) > 24);
    if (line) { g.lineWidth = line; g.strokeText(t, x, y); }
    g.fillStyle = fill; g.fillText(t, x, y);
  };
  const box = (x, y, w, h, rad, fill) => { g.beginPath(); g.roundRect(x, y, w, h, rad); g.fillStyle = fill; g.fill(); g.lineWidth = 11; g.stroke(); };
  put(o.head, 540, 300, 80, ink);
  put('Potty Report', 540, 430, 138, '#fff', 32);
  const img = new Image();
  img.src = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="416" height="384" viewBox="30 -30 260 240">' + $('poo').outerHTML + '</svg>');
  await img.decode();
  g.drawImage(img, 332, 480, 416, 384);
  put(o.time, 540, 1070, 250, '#fff', 44, 900);
  g.save(); g.translate(540, 1200); g.rotate(-.035); g.translate(-540, -1200);
  box(90, 1125, 900, 140, 50, '#ffd12e'); put(o.type, 540, 1222, 82, ink, 0, 820); g.restore();
  o.stats.forEach(([n, l], i) => {
    const x = 70 + i * 320;
    box(x, 1300, 300, 170, 40, '#fff'); put(n, x + 150, 1390, 82, ink, 0, 260);
    g.font = '800 36px "Baloo 2",sans-serif'; g.fillStyle = ink; g.fillText(l, x + 150, 1444);
  });
  put('How long does yours take?', 540, 1545, 60, ink);
  put(HANDLE, 540, 1622, 66, '#fff', 15);
  if (site) put(site, 540, 1684, 44, ink);
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('blob')), 'image/png'));
};

const makeCards = async () => {
  const mine = ++batch, list = [], week = weekLog();
  cards.forEach(c => URL.revokeObjectURL(c.url)); cards = [];
  $('cards').replaceChildren(); $('post').disabled = true;
  if (last) {
    const m = mins(last.s), nth = S.log.filter(e => day(e.t) === day(last.t) && e.t <= last.t).length, chai = Math.floor(m / 5);
    list.push({ bg: ['#ff5fa8', '#ff7dba'], head: S.name + '’s', time: span(last.s), type: persona(m),
      stats: [[String(reels(last.s)), 'reels watched'], [String(chai), 'chais missed'], ['#' + nth, 'trip today']],
      alt: S.name + '’s potty report: ' + span(last.s) });
  }
  if (week.length > 1) {
    list.push({ bg: ['#6fd6ff', '#93e2ff'], head: S.name + '’s 7-day', time: span(sum(week)), type: persona(mins(sum(week) / week.length)),
      stats: [[String(week.length), 'trips'], [span(sum(week) / week.length), 'average'], [span(Math.max(...week.map(e => e.s))), 'longest']],
      alt: S.name + '’s 7-day potty report: ' + span(sum(week)) });
  }
  const link = c => 'https://wa.me/?text=' + encodeURIComponent(c.alt + '. ' + c.type + '! How long does yours take?' + (site ? ' https://' + site + '/?ref=whatsapp' : ''));
  $('wa').href = link(list[0]);
  try {
    await Promise.all([document.fonts.load('80px "Bagel Fat One"'), document.fonts.load('800 40px "Baloo 2"')]);
    const blobs = await Promise.all(list.map(paint));
    if (mine !== batch) return;
    cards = blobs.map((b, i) => ({ url: URL.createObjectURL(b), file: new File([b], 'potty-report.png', { type: 'image/png' }), alt: list[i].alt, wa: link(list[i]) }));
    $('cards').replaceChildren(...cards.map(c => { const im = new Image(); im.src = c.url; im.alt = c.alt; return im; }));
    $('cards').scrollLeft = 0; $('post').disabled = false;
    $('swipe').hidden = cards.length < 2;
    track('card-made');
  } catch (e) { if (mine === batch) toast('The card didn’t load. Go back and try again.'); }
};
const current = () => {
  const box = $('cards'), mid = box.scrollLeft + box.clientWidth / 2;
  let best = 0, gap = Infinity;
  [...box.children].forEach((im, i) => { const d = Math.abs(im.offsetLeft - box.offsetLeft + im.offsetWidth / 2 - mid); if (d < gap) { gap = d; best = i; } });
  return cards[best];
};
$('cards').addEventListener('scroll', () => { const c = current(); if (c) $('wa').href = c.wa; });
// A website cannot open an app with a photo in it directly: both buttons open the phone's share list.
const canSend = d => self === top && navigator.canShare && navigator.canShare(d);
$('post').onclick = async () => {                          // image only, or Instagram may not be offered
  const c = current();
  if (!c) return;
  track('tap-instagram');
  try { navigator.clipboard.writeText(HANDLE).catch(() => {}); } catch (e) {}   // ready to paste as the tag
  if (canSend({ files: [c.file] })) {
    try { await navigator.share({ files: [c.file] }); track('share-completed'); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  if (self !== top) return toast('Instagram doesn’t open in the preview, only on the live site');
  if (inApp) return toast('Press and hold the card to save it, then add it to your story');
  // No share list on this browser: keep the image, then open Instagram's story camera (or the site on a computer).
  const a = document.createElement('a');
  a.href = c.url; a.download = 'potty-report.png'; a.click();
  setTimeout(() => { location.href = ios || /Android/.test(navigator.userAgent) ? 'instagram://story-camera' : 'https://www.instagram.com/'; }, 900);
};
$('wa').onclick = e => {
  track('tap-whatsapp');                                  // image with a caption and link; otherwise a plain WhatsApp link
  const c = current(), d = c && { files: [c.file], text: decodeURIComponent($('wa').href.split('text=')[1]) };
  if (!d || !canSend(d)) return;
  e.preventDefault();
  navigator.share(d).then(() => track('share-completed')).catch(x => { if (x.name !== 'AbortError') location.href = $('wa').href; });
};
$('tagme').onclick = async () => { track('handle-copied'); try { await navigator.clipboard.writeText(HANDLE); toast('Copied. Paste it in your story.'); } catch (e) { toast('Tag us in your story: ' + HANDLE); } };
document.querySelector('.by a').addEventListener('click', () => track('profile-opened'));
$('share').onclick = () => go('wrap');
$('week').onclick = () => { last = null; go('wrap'); };
$('wbk').onclick = () => go(last ? 'natija' : 'hisaab');

/* ---------- install / browser hint ---------- */
let prompt = null;
const inApp = /Instagram|FBAN|FBAV/i.test(navigator.userAgent);
const ios = /iPhone|iPad/.test(navigator.userAgent);
const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; hint(); });
const hint = () => {
  const t = installed || self !== top ? '' : inApp ? 'You’re inside Instagram. To keep your history, open this in your browser from the menu (three dots).'
    : prompt ? 'Keep this on your phone like an app.' : ios ? 'Want it as an app? In Safari, tap Share, then "Add to Home Screen". The history starts fresh there.' : '';
  $('hint').hidden = !t; $('htext').textContent = t; $('inst').hidden = !prompt || inApp;
};
$('inst').onclick = async () => { const p = prompt; prompt = null; p.prompt(); await p.userChoice; hint(); };

/* ---------- buttons ---------- */
let demoN = 0, sure = false;
$('b1').onclick = () => {
  if (!demo) { last = null; S.run = { t: Date.now(), n: 0, snooze: 0, end: 0 }; save(); track('timer-started'); }
  go('report');
};
$('b2').onclick = () => go('alarm');
$('more').onclick = () => {
  if (demo) { $('msg').textContent = lies[demoN++ % lies.length]; return; }
  $('msg').textContent = lies[S.run.n++ % lies.length];
  S.run.snooze = Date.now() + SNOOZE; save();
  clearTimeout(back);
  back = setTimeout(() => go('report'), 2500);
};
$('done').onclick = () => {
  if (demo) return go('start');
  if (elapsed() >= 3 * 3600) return go('sach');            // probably forgot to stop it
  $('len').value = $('len').defaultValue = mins(elapsed());
  finish();
};
$('hb').onclick = () => go('hisaab');
const step = d => { $('len').value = Math.min(600, Math.max(1, (parseInt($('len').value, 10) || 1) + d)); };
$('less').onclick = () => step(-1);
$('plus').onclick = () => step(1);
const finish = () => {
  if (!S.run) return go('start');
  const v = parseInt($('len').value, 10), m = Math.min(600, Math.max(1, v || 1));
  last = { t: S.run.t, s: v && $('len').value === $('len').defaultValue && elapsed() <= 36000 ? Math.max(1, elapsed()) : m * 60 };
  S.log.push(last); S.run = null; save(); track('trip-finished');
  go('natija');
};
$('haan').onclick = finish;
// Result page: tap for one minute, hold to run through them.
const adjust = d => {
  if (!last) return;
  last.s = Math.min(600, Math.max(1, mins(last.s) + d)) * 60;
  save(); draw.natija();
};
for (const [id, d] of [['nless', -1], ['nplus', 1]]) {
  let wait, run, held = false;
  const stop = () => { clearTimeout(wait); clearInterval(run); };
  $(id).addEventListener('pointerdown', () => { held = false; stop(); wait = setTimeout(() => { held = true; run = setInterval(() => adjust(d), 90); }, 450); });
  for (const e of ['pointerup', 'pointerleave', 'pointercancel']) $(id).addEventListener(e, stop);
  $(id).addEventListener('contextmenu', e => e.preventDefault());
  $(id).onclick = () => { if (!held) adjust(d); held = false; };
}
$('oops').onclick = () => { S.run = null; save(); go('start'); };
$('tohis').onclick = () => go('hisaab');
$('bk').onclick = () => go('start');
$('new').onclick = () => S.run ? go('report') : $('b1').onclick();
$('all').onclick = () => { shown += 50; list(); };
$('add').onsubmit = ev => {
  ev.preventDefault();
  const t = new Date($('at').value).getTime(), m = parseInt($('am').value, 10);
  if (!(t <= Date.now())) return toast('Check the time. No potties from the future.');
  if (!(m >= 1 && m <= 600)) return toast('Enter 1 to 600 minutes');
  S.log.push({ t, s: m * 60 }); save();
  $('add').reset(); $('addbox').open = false; draw.hisaab(); toast('Added');
};
$('name').onchange = () => { S.name = $('name').value.trim().slice(0, 12) || 'Patidev'; save(); $('name').value = $('hname').textContent = S.name; };
$('sound').onchange = () => { S.sound = $('sound').checked; save(); };
$('wipe').onclick = () => {
  if (!sure) { sure = true; $('wipe').textContent = 'Sure? This can’t be undone'; return; }
  const n = S.name, s = S.sound; S = fresh(); S.name = n; S.sound = s; last = null; save(); draw.hisaab(); toast('All cleared');
};

setInterval(() => {
  if (!$('report').hidden) tick();
  if (!demo && S.run && S.run.snooze && Date.now() >= S.run.snooze && !$('report').hidden) go('alarm');
}, 250);
addEventListener('storage', e => { if (e.key === KEY) { load(); go(location.hash.slice(1)); } });

if (demo) show('start'); else go(location.hash.slice(1) || 'start');
if ('serviceWorker' in navigator && self === top && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
