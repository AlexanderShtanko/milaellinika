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

/* Прерывает распознавание; обещание из listen() вернёт то, что успело распознаться. */
export function abort() { if (active) { try { active.abort(); } catch (e) {} active = null; } }
/* Просит закончить: браузер отдаст финальный результат. */
export function finish() { if (active) { try { active.stop(); } catch (e) {} } }

/* Слушает одну фразу. onInterim(text) вызывается с промежуточным текстом.
   Возвращает {alts: [варианты], error: null | 'denied' | 'nospeech' | 'network' | 'other'}. */
export function listen(onInterim) {
  abort();
  return new Promise(res => {
    let r;
    try { r = new Rec(); } catch (e) { blocked = true; res({alts: [], error: 'other'}); return; }
    r.lang = 'el-GR'; r.interimResults = true; r.maxAlternatives = 5; r.continuous = false;
    active = r;
    let alts = [], err = null, done = false;
    const fin = () => { if (done) return; done = true; if (active === r) active = null; res({alts, error: alts.length ? null : (err || 'nospeech')}); };
    r.onresult = e => {
      const fin = [], tmp = [];
      for (let i = 0; i < e.results.length; i++) {
        const x = e.results[i];
        if (x.isFinal) fin.push(Array.from(x).map(a => a.transcript)); else tmp.push(x[0].transcript);
      }
      if (fin.length) {
        /* Соединяем финальные куски: первый вариант каждого куска плюс альтернативы последнего. */
        const head = fin.slice(0, -1).map(a => a[0]).join(' ');
        alts = fin[fin.length - 1].map(a => (head + ' ' + a).trim());
      }
      if (onInterim) onInterim([...fin.map(a => a[0]), ...tmp].join(' ').trim());
    };
    r.onerror = e => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed' || e.error === 'audio-capture') { blocked = true; err = 'denied'; }
      else if (e.error === 'no-speech' || e.error === 'aborted') err = 'nospeech';
      else if (e.error === 'network') err = 'network';
      else err = 'other';
    };
    r.onend = fin;
    try { r.start(); } catch (e) { err = 'other'; fin(); }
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
