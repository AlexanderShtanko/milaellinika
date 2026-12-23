/* «Занятие дня»: 15 минут на словарный запас.
   Слова берутся из ключевых слов всех текстов (поле words), у каждого слова своё интервальное повторение в S.words.
   Порядок занятия: 1) повторение слов, срок которых подошёл; 2) новые слова с примером из текста;
   3) узнавание (греческое → выбрать перевод); 4) вспомнить (русское → сказать по-гречески);
   5) слова в контексте (послушать и повторить фразу из текста); итог и серия дней. */
import { $, app, esc, day } from '../util.js';
import { S, save, IV } from '../store.js';
import { TEXTS } from '../content.js';
import { say, stop, beep, voiceOpts } from '../player.js';
import * as SR from '../speech.js';

const GOAL = 15 * 60;          // цель на день, секунды
const REVIEW_MAX = 6 * 60;     // повторение не дольше 6 минут, чтобы осталось время на новое
const STEPS = ['Повторение', 'Новые слова', 'Узнавание', 'Вспомнить', 'В контексте', 'Итог'];

/* ---------- данные ---------- */

const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ς/g, 'σ');
const STOP = new Set('ο η το οι τα τον την του της των τουσ τισ στο στη στην στον στα να θα με σε και για απο'.split(' '));
const toks = s => norm(s).split(/[^\p{L}]+/u).filter(Boolean);
/* Основа для поиска слова в тексте: самое длинное значимое слово без окончания. */
/* Вторая основа короче: глаголы меняют основу (ξεκουράζομαι → ξεκουραστείτε). */
function stemsOf(el) {
  const w = toks(el).filter(x => !STOP.has(x)).sort((a, b) => b.length - a.length)[0] || '';
  return [w.slice(0, Math.max(4, w.length - (w.length >= 8 ? 3 : 2))), w.slice(0, Math.max(4, Math.ceil(w.length * 0.6)))];
}
const hits = (sentence, stem) => !!stem && toks(sentence).some(x => x.startsWith(stem));

/* Все слова всех текстов без повторов, в порядке текстов. Пример — первая фраза текста, где слово встречается. */
let POOL = null;
function pool() {
  if (POOL) return POOL;
  const seen = new Set(); POOL = [];
  for (const t of TEXTS) for (const [el, ru] of t.kw) {
    const k = norm(el).trim(); if (seen.has(k)) continue; seen.add(k);
    let stem = '', ln = null;
    for (const st of stemsOf(el)) { ln = t.lines.find(l => hits(l[1], st)); if (ln) { stem = st; break; } }
    POOL.push({el, ru, tid: t.id, stem, ctx: ln ? [ln[1], ln[2]] : null});
  }
  return POOL;
}
const W = el => pool().find(w => w.el === el);

/* Состояние слова: {box, due, seen, miss}. */
const wordsDue = () => pool().filter(w => S.words[w.el] && S.words[w.el].due <= day());
const wordsNew = () => pool().filter(w => !S.words[w.el]);
export const learned = () => Object.keys(S.words).length;
export const dueCount = () => wordsDue().length;

/* Учёт времени и серии по дням: S.daily.days[ГГГГ-ММ-ДД] = {sec, done}. */
const today = () => (S.daily.days[day()] = S.daily.days[day()] || {sec: 0, done: false});
export const todaySec = () => (S.daily.days[day()] || {sec: 0}).sec;
export const todayDone = () => !!(S.daily.days[day()] || {}).done;
export function streak() {
  let n = 0;
  const ok = d => S.daily.days[d] && S.daily.days[d].done;
  let k = ok(day()) ? 0 : -1;             // сегодня ещё не занимались: серия не обрывается до конца дня
  while (ok(day(k))) { n++; k--; }
  return n;
}
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const plural = (n, a, b, c) => { const m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 10 || h >= 20) ? b : c; };
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------- занятие ---------- */

/* D.step — номер шага (0–5), D.q — очередь слов шага, D.show — ответ открыт, D.pick — выбранный вариант,
   D.opts — варианты ответа, D.sr — распознавание, D.res — итоги {rev, ok, nw}, D.revT — когда началось повторение. */
let D = null, tick = null, goalBeeped = false;

function plan() {
  const due = shuffle(wordsDue()).sort((a, b) => S.words[a.el].due.localeCompare(S.words[b.el].due)).map(w => w.el);
  const nNew = due.length > 40 ? Math.min(4, S.daily.newN) : S.daily.newN;   // большой долг по повторению: новых меньше
  const fresh = wordsNew().slice(0, nNew).map(w => w.el);
  return {due, fresh};
}

function start() {
  const p = plan();
  D = {step: 0, q: p.due, fresh: p.fresh, show: false, pick: null, opts: null, sr: null, res: {rev: 0, ok: 0, nw: 0}, graded: new Set(), revT: 0, started: true};
  if (!D.q.length) toStep(1); else { D.revT = today().sec; render(); }
}

function toStep(n) {
  D.step = n; D.show = false; D.pick = null; D.opts = null; D.sr = null; SR.abort();
  if (n === 1) D.q = D.fresh.slice();
  if (n === 2) D.q = shuffle(D.fresh.slice());
  if (n === 3) D.q = shuffle(D.fresh.slice());
  if (n === 4) D.q = D.fresh.filter(el => W(el) && W(el).ctx);
  if (n === 5) { today().done = true; save(); }
  if (n >= 1 && n <= 4 && !D.q.length) { toStep(n === 1 ? 5 : n + 1); return; }
  render(); window.scrollTo(0, 0);
  autoplay();
}

function autoplay() {
  const el = D.q[0]; if (!el) return;
  if (D.step === 1 || D.step === 2) say(el);
  if (D.step === 4) say(W(el).ctx[0]);
}

/* Варианты ответа: сначала слова того же текста (они похожи по теме, так честнее), потом любые. */
function options(el, field) {
  const w = W(el);
  const same = shuffle(pool().filter(x => x.tid === w.tid && x.el !== el && x.ru !== w.ru));
  const any = shuffle(pool().filter(x => x.tid !== w.tid && x.ru !== w.ru));
  return shuffle([w, ...same.slice(0, 2), ...any].slice(0, 4)).map(x => x[field]);
}

/* Оценка слова в интервальном повторении. g: 0 снова, 1 трудно, 2 легко. */
function grade(el, g) {
  const c = S.words[el] || (S.words[el] = {box: 0, due: day(), seen: day(), miss: 0});
  if (g === 0) { c.box = 0; c.due = day(1); c.miss++; }
  else if (g === 1) { c.due = day(1); }
  else { c.due = day(IV[Math.min(c.box, 5)]); c.box = Math.min(c.box + 1, 5); }
  save();
}

/* Незаконченное занятие хранится до конца дня в S.daily.sess, чтобы продолжить его после закрытия страницы. */
function keep() {
  S.daily.sess = D && D.started && D.step < 5 ? {date: day(), step: D.step, q: D.q, fresh: D.fresh, res: D.res, graded: [...D.graded], revT: D.revT} : null;
  save();
}
function saved() {
  const s = S.daily.sess;
  return s && s.date === day() && s.q.length && [...s.q, ...s.fresh].every(W) ? s : null;
}
export const openStep = () => { const s = saved(); return s ? STEPS[s.step] : ''; };

/* ---------- отрисовка ---------- */

function header() {
  const sec = todaySec(), pct = Math.min(100, sec / GOAL * 100);
  return `<a class="back" href="#home">← Все тексты</a><h1>Занятие дня</h1>
  <div class="dbar"><div class="dtime"><span id="dsec">${fmt(sec)}</span> из 15:00</div><div class="track"><i id="dfill" style="width:${pct}%"></i></div></div>
  ${D && D.started ? `<div class="dsteps">${STEPS.map((s, k) => `<span class="${k === D.step ? 'on' : k < D.step ? 'd' : ''}">${k + 1}. ${s}</span>`).join('')}</div>` : ''}`;
}

function intro() {
  const p = plan(), st = streak(), total = pool().length;
  const est = Math.round(p.due.length * 0.25 + p.fresh.length * 1.2);
  return `${header()}
  <p class="sub">15 минут в день на слова из всех текстов приложения. Каждое слово вы слышите, узнаёте, вспоминаете вслух и встречаете во фразе из диалога или рассказа. Выученные слова возвращаются на повторение через 1, 2, 4, 8, 16 и 32 дня.</p>
  <div class="today dstats">
   <div><b>${st ? `🔥 ${st} ${plural(st, 'день', 'дня', 'дней')} подряд` : 'Серия: начните сегодня'}</b><small>${todayDone() ? 'сегодня занятие пройдено' : 'занятие засчитывается, когда пройдены все шаги'}</small></div>
   <div><b>Слов в работе: ${learned()} из ${total}</b><small>${p.due.length ? `на повторение сегодня: ${p.due.length}` : 'на повторение сегодня ничего'}</small></div>
  </div>
  ${calendar()}
  <div class="panel">
   <h2 style="margin-top:0">Сегодня</h2>
   <ol class="dplan">
    <li><b>Повторение:</b> ${p.due.length ? `${p.due.length} ${plural(p.due.length, 'слово', 'слова', 'слов')} (не дольше 6 минут)` : 'нет слов на сегодня, шаг пропускается'}</li>
    <li><b>Новые слова:</b> ${p.fresh.length ? `${p.fresh.length}, с примерами из текстов` : 'все слова уже в работе: занимайтесь повторением'}</li>
    <li><b>Узнавание, Вспомнить, В контексте:</b> закрепление новых слов вслух</li>
   </ol>
   <div class="row" style="margin-top:14px">
    <button class="btn sun" data-act="dstart" ${p.due.length + p.fresh.length ? '' : 'disabled'}>Начать занятие${est ? ` · около ${Math.max(5, Math.min(20, est))} мин` : ''}</button>
    <label class="set" style="margin:0">Новых слов за раз <select id="dnew">${[5, 8, 10, 12].map(v => `<option value="${v}"${S.daily.newN == v ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
   </div>
  </div>
  <div class="set"><label>Скорость <select id="rate">${[0.7, 0.8, 0.9, 1, 1.1].map(v => `<option value="${v}"${S.rate == v ? ' selected' : ''}>${String(v).replace('.', ',')}</option>`).join('')}</select></label><label>Голос <select id="voice">${voiceOpts()}</select></label></div>`;
}

/* Последние 14 дней: закрашен день, когда занятие пройдено. */
function calendar() {
  const cells = [];
  for (let k = -13; k <= 0; k++) {
    const d = day(k), r = S.daily.days[d];
    const t = r ? `${d}: ${Math.round(r.sec / 60)} мин${r.done ? ', пройдено' : ''}` : d;
    cells.push(`<i class="${r && r.done ? 'd' : r && r.sec > 60 ? 'p' : ''}${k === 0 ? ' now' : ''}" title="${t}"></i>`);
  }
  return `<div class="dcal" aria-label="Последние 14 дней">${cells.join('')}<small>14 дней</small></div>`;
}

const wordBig = el => `<div class="el" lang="el">${esc(el)}</div>`;
const sayBtn = (el, label = '▶') => `<button class="btn ghost sm" data-act="dsay" data-t="${esc(el)}" aria-label="Прослушать">${label}</button>`;
/* Фраза из текста с подсвеченным словом. */
function ctxHtml(w) {
  if (!w.ctx) return '';
  const parts = w.ctx[0].split(/([\p{L}\p{M}]+)/u);
  const html = parts.map(p => /\p{L}/u.test(p) && hits(p, w.stem) ? `<mark>${esc(p)}</mark>` : esc(p)).join('');
  return `<div class="dctx"><div lang="el">${html}</div><div class="ru">${esc(w.ctx[1])}</div></div>`;
}
const left = () => `<div class="dleft">Осталось: ${D.q.length}</div>`;

const SR_ERR = {denied: 'Микрофон недоступен. Скажите вслух и откройте ответ.', nospeech: 'Ничего не услышано. Попробуйте ещё раз.', network: 'Распознавание не работает без интернета.', other: 'Распознавание не сработало. Скажите вслух и откройте ответ.'};
function micHtml(el) {
  const sr = D.sr && D.sr.el === el ? D.sr : null;
  if (sr && sr.st === 'listen') return `<div class="ctl" style="justify-content:center"><span class="say"><span class="rec-dot" aria-hidden="true"></span> Слушаю…</span><span class="live" id="srlive" lang="el" aria-live="polite"></span><button class="btn sm" data-act="srstop">■ Готово</button></div>`;
  if (sr && sr.res) { const p = Math.round(sr.res.score * 100); const k = p >= 80 ? 'ok' : p >= 50 ? 'mid' : 'no';
    return `<p><span class="mark ${k}">${{ok: '✓ Верно', mid: '≈ Почти', no: '✗ Не совпало'}[k]}</span> Услышано: <span lang="el">«${esc(sr.res.heard)}»</span></p>`; }
  if (sr && sr.err) return `<p class="warn-t">${SR_ERR[sr.err] || SR_ERR.other}</p>`;
  return '';
}

/* Карточка «русское → скажите по-гречески» для шагов 1 и 4. */
function recallCard(title, hint) {
  const el = D.q[0], w = W(el);
  const mic = SR.available() && !D.show ? `<button class="btn" data-act="drec">🎤 Сказать</button>` : '';
  return `<h2>${title}</h2><p class="hint">${hint}</p>
  <div class="panel flash">${left()}<div class="ru">${esc(w.ru)}</div>
   ${D.show ? `<div class="el" lang="el">${esc(el)}</div>${ctxHtml(w)}` : '<div class="el"></div>'}
   ${micHtml(el)}
   <div class="row" style="justify-content:center;margin-top:18px">${D.show
    ? `<button class="btn g-no" data-act="dgrade" data-g="0">Не вспомнил</button><button class="btn sun" data-act="dgrade" data-g="1">С трудом</button><button class="btn g-ok" data-act="dgrade" data-g="2">Легко</button>${sayBtn(el)}`
    : `${mic}<button class="btn ${mic ? 'ghost' : ''}" data-act="dshow">Показать и послушать</button>`}</div></div>`;
}

function body() {
  const el = D.q[0], w = el && W(el);
  switch (D.step) {
    case 0: return recallCard('Повторение', 'Видите перевод — скажите слово по-гречески вслух, с артиклем. Потом откройте и честно оцените себя: от этого зависит, когда слово вернётся.');
    case 1: return `<h2>Новые слова</h2><p class="hint">Послушайте слово, повторите его вслух 2–3 раза и прочитайте пример из текста.</p>
     <div class="panel flash"><div class="dleft">${D.fresh.length - D.q.length + 1} из ${D.fresh.length}</div>${wordBig(el)}<div class="ru" style="font-size:20px;font-weight:500;margin-top:6px">${esc(w.ru)}</div>
     ${ctxHtml(w)}<div class="row" style="justify-content:center;margin-top:18px">${sayBtn(el, '▶ Слово')}${w.ctx ? sayBtn(w.ctx[0], '▶ Пример') : ''}<button class="btn" data-act="dnext">Дальше ▸</button></div></div>`;
    case 2: {
      if (!D.opts) D.opts = options(el, 'ru');
      return `<h2>Узнавание</h2><p class="hint">Послушайте и выберите перевод.</p>
      <div class="panel flash">${left()}${wordBig(el)}<div class="row" style="justify-content:center;margin:8px 0 16px">${sayBtn(el)}</div>
      <div class="dopts">${D.opts.map((o, k) => `<button class="dopt${D.pick !== null ? (o === w.ru ? ' ok' : k === D.pick ? ' no' : '') : ''}" data-act="dpick" data-k="${k}" ${D.pick !== null ? 'disabled' : ''}>${esc(o)}</button>`).join('')}</div>
      ${D.pick !== null && D.opts[D.pick] !== w.ru ? `<div class="row" style="justify-content:center;margin-top:16px"><button class="btn" data-act="dnext">Дальше ▸</button></div>` : ''}</div>`;
    }
    case 3: return recallCard('Вспомнить', 'Теперь наоборот: по переводу скажите новое слово по-гречески вслух, затем откройте и оцените себя.');
    case 4: return `<h2>В контексте</h2><p class="hint">Послушайте фразу из текста и повторите её вслух целиком, с той же интонацией. Перевод открывается нажатием.</p>
     <div class="panel flash">${left()}<div class="tr-tap">${ctxHtml(w)}</div>
     <div class="row" style="justify-content:center;margin-top:18px">${sayBtn(w.ctx[0], '▶ Ещё раз')}<a class="btn ghost sm" href="#t-${w.tid}" style="text-decoration:none;display:inline-flex;align-items:center">Открыть текст</a><button class="btn" data-act="dnext">Повторил ▸</button></div></div>`;
    case 5: {
      const r = D.res, st = streak();
      return `<div class="panel flash"><div style="font-size:48px">🎉</div><div class="ru">Занятие дня пройдено</div>
      <p class="res">${st ? `🔥 ${st} ${plural(st, 'день', 'дня', 'дней')} подряд · ` : ''}${fmt(todaySec())} сегодня</p>
      <p>Повторено слов: ${r.rev}${r.rev ? `, из них легко: ${r.ok}` : ''}. Новых слов: ${r.nw}. Всего в работе: ${learned()} из ${pool().length}.</p>
      ${todaySec() < GOAL ? `<p class="hint">До 15 минут ещё ${fmt(GOAL - todaySec())}. Хорошее продолжение: откройте любой текст и пройдите шаг «Перевод → речь».</p>` : ''}
      <div class="row" style="justify-content:center;margin-top:12px">${wordsDue().length ? '<button class="btn" data-act="dstart">Повторить ещё</button>' : ''}<a class="btn ghost" href="#home" style="text-decoration:none;display:inline-flex;align-items:center">К текстам</a></div></div>${calendar()}`;
    }
  }
  return '';
}

function render() {
  if (D) keep();
  app.innerHTML = D && D.started ? header() + (D.back ? '<div class="backto"><span>📍 Продолжаем с места остановки</span><button class="btn ghost sm" data-act="dstart">Начать заново</button></div>' : '') + body() : intro();
  $('#player').hidden = true;
}

/* ---------- таймер ---------- */

function startTick() {
  clearInterval(tick);
  tick = setInterval(() => {
    if (document.hidden || location.hash !== '#daily') return;
    const r = today(); r.sec++;
    if (r.sec % 5 === 0) save();
    const s = $('#dsec'), f = $('#dfill');
    if (s) s.textContent = fmt(r.sec);
    if (f) f.style.width = Math.min(100, r.sec / GOAL * 100) + '%';
    if (r.sec === GOAL && !goalBeeped) { goalBeeped = true; beep(); }
    /* Повторение ограничено по времени: оставшиеся слова подождут до завтра. */
    if (D && D.step === 0 && !D.show && r.sec - D.revT > REVIEW_MAX) toStep(1);
  }, 1000);
}
export function leave() { clearInterval(tick); SR.abort(); save(); }

export function daily() {
  if (D && D.step === 5) D = null;   // после итога снова показываем вступление
  const s = !D && saved();
  if (s) D = {...s, q: s.q.slice(), res: {...s.res}, graded: new Set(s.graded), show: false, pick: null, opts: null, sr: null, started: true, back: true};
  render(); startTick();
}

/* ---------- действия ---------- */

async function rec() {
  const el = D.q[0]; if (window.speechSynthesis) speechSynthesis.cancel();
  const s = {el, st: 'listen'}; D.sr = s; render();
  const out = await SR.listen(t => { const e = $('#srlive'); if (e) e.textContent = t; });
  if (D.sr !== s) return;
  if (out.error) { D.sr = {el, err: out.error}; render(); return; }
  /* Артикль можно не говорить: сравниваем и с ним, и без него. */
  const bare = el.split(/\s+/).filter(x => !STOP.has(norm(x))).join(' ') || el;
  const a = SR.compare(el, out.alts), b = SR.compare(bare, out.alts);
  D.sr = {el, res: a.score >= b.score ? a : b}; D.show = true; render(); say(el);
}

export const actions = {
  dstart() { start(); },
  dsay(b) { say(b.dataset.t); },
  dshow() { D.show = true; SR.abort(); D.sr = D.sr && D.sr.res ? D.sr : null; render(); say(D.q[0]); },
  drec() { rec(); },
  dgrade(b) {
    const g = +b.dataset.g, el = D.q.shift();
    /* Первая оценка задаёт интервал; «Не вспомнил» возвращает слово в конец шага ещё один раз. */
    if (!D.graded.has(el)) {
      D.graded.add(el); grade(el, g);
      if (D.step === 0) { D.res.rev++; if (g === 2) D.res.ok++; } else D.res.nw++;
      if (g === 0) D.q.push(el);
    }
    D.show = false; D.sr = null; SR.abort();
    if (!D.q.length) toStep(D.step + 1); else render();
  },
  dpick(b) {
    const k = +b.dataset.k, el = D.q[0], w = W(el); D.pick = k;
    if (D.opts[k] === w.ru) { render(); setTimeout(() => { if (D.q[0] === el && D.pick === k) actions.dnext(); }, 700); }
    else { D.q.push(el); render(); say(el); }
  },
  dnext() {
    D.q.shift(); D.pick = null; D.opts = null;
    if (!D.q.length) toStep(D.step + 1); else { render(); autoplay(); }
  },
};

export const settings = {
  dnew(v) { S.daily.newN = +v; save(); render(); },
};
