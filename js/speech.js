/* Распознавание речи el-GR (Web Speech API) и мягкое сравнение с ожидаемой фразой.
   Где API нет (Firefox) или микрофон запрещён (встроенный фрейм), available() даёт false,
   и упражнение работает по-старому: «скажите вслух и откройте». */

const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
let blocked = false;   // пользователь или страница запретили микрофон
let active = null;     // текущий объект распознавания

function micAllowedByPolicy() {
  try {
    const fp = document.permissionsPolicy || document.featurePolicy;
    if (fp && typeof fp.allowsFeature === 'function') return fp.allowsFeature('microphone');
  } catch (e) {}
  return true;
}

export const available = () => !!Rec && !blocked && window.isSecureContext !== false && micAllowedByPolicy();
export const listening = () => !!active;

/* Запись не обрывается на паузах: распознаватель перезапускается, пока ученик не нажмёт «Готово»
   или не замолчит надолго. На Android continuous-режим дублирует результаты, там короткие сессии подряд. */
const CONT = !/Android/i.test(navigator.userAgent);
const SILENCE_AFTER = 5000;  // тишина после сказанного, мс
const SILENCE_START = 12000; // если ничего не сказано
const MAX_LEN = 60000;

/* Прерывает распознавание; обещание из listen() вернёт то, что успело распознаться. */
export function abort() { if (active) active.abort(); }
/* «Готово»: дождаться последнего куска и вернуть результат. */
export function finish() { if (active) active.finish(); }

/* Слушает реплику. onInterim(text) вызывается с текущим текстом.
   Возвращает {alts: [варианты], error: null | 'denied' | 'nospeech' | 'network' | 'other'}. */
export function listen(onInterim) {
  abort();
  return new Promise(res => {
    const chunks = [];      // готовые куски прошлых сессий: массивы вариантов
    let sess = [], interim = '', r = null, err = null, stopping = false, done = false;
    const t0 = Date.now(); let last = t0;
    const text = () => [...chunks, ...sess].map(a => a[0]).concat(interim ? [interim] : []).join(' ').replace(/\s+/g, ' ').trim();
    const heard = () => chunks.length + sess.length > 0 || !!interim;
    const resolve = () => {
      if (done) return; done = true; clearInterval(tick); active = null;
      const all = [...chunks, ...sess];
      if (!all.length && interim) all.push([interim]);
      const head = all.slice(0, -1).map(a => a[0]).join(' ');
      const alts = all.length ? all[all.length - 1].map(a => (head + ' ' + a).replace(/\s+/g, ' ').trim()) : [];
      res({alts, error: alts.length ? null : (err || 'nospeech')});
    };
    const start = () => {
      try { r = new Rec(); } catch (e) { blocked = true; err = 'other'; resolve(); return; }
      r.lang = 'el-GR'; r.interimResults = true; r.maxAlternatives = 5; r.continuous = CONT;
      sess = []; interim = '';
      r.onresult = e => {
        const f = [], tmp = [];
        for (let i = 0; i < e.results.length; i++) {
          const x = e.results[i];
          if (x.isFinal) f.push(Array.from(x).map(a => a.transcript.trim()).filter(Boolean)); else tmp.push(x[0].transcript);
        }
        sess = f.filter(a => a.length); interim = tmp.join(' ').trim(); last = Date.now();
        if (onInterim) onInterim(text());
      };
      r.onerror = e => {
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed' || e.error === 'audio-capture') { blocked = true; err = 'denied'; stopping = true; }
        else if (e.error === 'network') { err = 'network'; stopping = true; }
        else if (e.error !== 'no-speech' && e.error !== 'aborted') { err = 'other'; stopping = true; }
      };
      r.onend = () => {
        /* Недоговорённый промежуточный текст тоже сохраняем: при перезапуске он бы потерялся. */
        chunks.push(...sess); if (interim) chunks.push([interim]); sess = []; interim = '';
        if (stopping) resolve(); else setTimeout(() => { if (!done) start(); }, 120);
      };
      try { r.start(); } catch (e) { err = 'other'; resolve(); }
    };
    const end = () => { if (stopping) return; stopping = true; try { r.stop(); } catch (e) { resolve(); } setTimeout(resolve, 2500); };
    const tick = setInterval(() => {
      const now = Date.now();
      if (now - t0 > MAX_LEN || now - last > (heard() ? SILENCE_AFTER : SILENCE_START)) end();
    }, 250);
    active = {finish: end, abort: () => { stopping = true; try { r.abort(); } catch (e) {} resolve(); }};
    start();
  });
}

/* ---------- сравнение ---------- */

/* Нижний регистр, без ударений и диалитики, ς → σ, без пунктуации. */
export const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ς/g, 'σ')
  .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/* Распознаватель пишет числа цифрами, а в тексте они словами. */
const NUM = ['μηδεν', 'ενα', 'δυο', 'τρια', 'τεσσερα', 'πεντε', 'εξι', 'εφτα', 'οχτω', 'εννια', 'δεκα', 'εντεκα', 'δωδεκα'];
const NUM_ALT = {1: ['ενασ', 'μια'], 3: ['τρεισ'], 4: ['τεσσερισ'], 7: ['επτα'], 8: ['οκτω'], 9: ['εννεα']};
const numMatch = (e, g) => /^\d+$/.test(g) && +g <= 12 && (NUM[+g] === e || (NUM_ALT[+g] || []).includes(e));
/* Слова совпадают, если звучат одинаково: распознаватель путает написание ει/η/ι/οι/υ, ο/ω, αι/ε.
   Другое окончание (ήθελα/ήθελε) — уже ошибка, её важно видеть. */
const sound = s => s.replace(/ου/g, 'U').replace(/ει|οι|η|υ/g, 'ι').replace(/ω/g, 'ο').replace(/αι/g, 'ε');
const same = (e, g) => e === g || sound(e) === sound(g) || numMatch(e, g);

/* Выравнивание слов (наибольшая общая подпоследовательность). Возвращает, какие ожидаемые слова прозвучали. */
function align(exp, got) {
  const n = exp.length, m = got.length;
  const d = Array.from({length: n + 1}, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
    d[i][j] = same(exp[i], got[j]) ? d[i + 1][j + 1] + 1 : Math.max(d[i + 1][j], d[i][j + 1]);
  const hit = new Array(n).fill(false);
  for (let i = 0, j = 0; i < n && j < m;) {
    if (same(exp[i], got[j]) && d[i][j] === d[i + 1][j + 1] + 1) { hit[i] = true; i++; j++; }
    else if (d[i + 1][j] >= d[i][j + 1]) i++; else j++;
  }
  return hit;
}

/* Сравнивает ожидаемую фразу с вариантами распознавания, берёт лучший.
   Возвращает {words: [[исходное слово, совпало?]], score: 0..1, heard: строка}. */
export function compare(expected, alts) {
  const words = expected.split(/\s+/).filter(w => norm(w));
  const exp = words.map(norm);
  let best = {hit: exp.map(() => false), score: 0, heard: alts[0] || ''};
  for (const a of alts) {
    const got = norm(a).split(' ').filter(Boolean);
    const hit = align(exp, got);
    const k = hit.filter(Boolean).length;
    /* Штраф за лишние слова, чтобы бормотание длинной фразы не давало 100%. */
    const score = exp.length ? k / Math.max(exp.length, got.length * 0.85) : 0;
    if (score > best.score) best = {hit, score: Math.min(1, score), heard: a};
  }
  return {words: words.map((w, i) => [w, best.hit[i]]), score: best.score, heard: best.heard};
}
