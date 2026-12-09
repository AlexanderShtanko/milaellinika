/* Формат файла текста (content/texts/<id>.json) и его проверка.
   Модуль не трогает DOM, поэтому им пользуются и приложение, и tools/validate.mjs.

   normalizeText превращает удобный для человека файл в компактный вид, с которым работает приложение:
     lvl 'B1'|'B2', kind 'd'|'s', topic, el, ru   заголовок и метки
     c, ico                                         цвет и эмодзи обложки
     sp {A:'Имя',B:'Имя'}                           участники диалога
     lines [[кто, el, ru], …]                       реплики (у рассказа «кто» пустой)
     sc [[номер первой реплики, эмодзи, подпись], …] сцены «Сюжета в картинках»
     kw, ph, q [[el, ru], …]                        слова, фразы, вопросы
     task                                           задание для говорения */

export const LEVELS = ['B1', 'B2'];
const TYPES = {dialogue: 'd', story: 's'};

export function normalizeText(id, raw) {
  const errs = [];
  const need = (ok, msg) => { if (!ok) errs.push(msg); };
  const str = v => typeof v === 'string' && v.trim() !== '';
  const pairs = (name, min) => {
    const a = raw[name];
    if (!Array.isArray(a) || a.length < min) { errs.push(`«${name}»: нужен список хотя бы из ${min} пар {el, ru}`); return []; }
    a.forEach((p, i) => need(p && str(p.el) && str(p.ru), `«${name}», запись ${i + 1}: нужны непустые el и ru`));
    return a.map(p => [p && p.el, p && p.ru]);
  };

  need(raw && typeof raw === 'object' && !Array.isArray(raw), 'файл должен быть объектом { … }');
  if (errs.length) throw new Error(errs[0]);
  need(/^[a-z0-9-]+$/.test(id), 'имя файла: только латинские строчные буквы, цифры и дефис');
  need(LEVELS.includes(raw.level), `«level»: ${LEVELS.join(' или ')}`);
  need(raw.type in TYPES, '«type»: dialogue или story');
  need(str(raw.topic), '«topic»: тема по-русски');
  need(raw.title && str(raw.title.el) && str(raw.title.ru), '«title»: нужны el и ru');
  need(raw.cover && /^#[0-9a-f]{6}$/i.test(raw.cover.color || '') && str(raw.cover.emoji), '«cover»: color вида #2f7fd1 и emoji');
  need(str(raw.task), '«task»: задание для говорения');

  const dialogue = raw.type === 'dialogue';
  const sp = dialogue ? raw.speakers : undefined;
  if (dialogue) need(sp && str(sp.A) && str(sp.B) && Object.keys(sp).length === 2, '«speakers»: в диалоге нужны ровно два участника, A и B');

  const lines = [], sc = [];
  need(Array.isArray(raw.lines) && raw.lines.length > 0, '«lines»: нужен непустой список');
  (Array.isArray(raw.lines) ? raw.lines : []).forEach((l, i) => {
    const at = `«lines», запись ${i + 1}`;
    if (l && 'scene' in l) {
      need(str(l.scene) && str(l.ru), `${at}: у сцены нужны scene (эмодзи) и ru (подпись)`);
      need(!sc.length || sc[sc.length - 1][0] !== lines.length, `${at}: две сцены подряд без реплик между ними`);
      sc.push([lines.length, l.scene, l.ru]);
      return;
    }
    need(l && str(l.el) && str(l.ru), `${at}: нужны непустые el и ru`);
    if (dialogue) need(l && (l.who === 'A' || l.who === 'B'), `${at}: в диалоге нужно who: "A" или "B"`);
    else need(!(l && l.who), `${at}: в рассказе поле who не нужно`);
    lines.push([dialogue && l ? l.who : '', l && l.el, l && l.ru]);
  });
  need(sc.length > 0, '«lines»: нужна хотя бы одна сцена {scene, ru}');
  need(!sc.length || sc[0][0] === 0, '«lines»: первой записью должна идти сцена');
  need(!sc.length || sc[sc.length - 1][0] < lines.length, '«lines»: после последней сцены должны идти реплики');

  const kw = pairs('words', 1), ph = pairs('phrases', 1), q = pairs('questions', 1);
  if (errs.length) throw new Error(errs.join('; '));

  const t = {id, lvl: raw.level, kind: TYPES[raw.type], topic: raw.topic, el: raw.title.el, ru: raw.title.ru};
  if (sp) t.sp = {A: sp.A, B: sp.B};
  return Object.assign(t, {lines, ph, task: raw.task, q, c: raw.cover.color, ico: raw.cover.emoji, sc, kw});
}

/* Список текстов из content/index.json: {"texts": ["flat", "doctor", …]}. */
export function normalizeIndex(raw) {
  const ids = raw && raw.texts;
  if (!Array.isArray(ids) || !ids.every(x => typeof x === 'string')) throw new Error('content/index.json: нужен объект {"texts": ["имя-файла", …]}');
  const dup = ids.find((x, i) => ids.indexOf(x) !== i);
  if (dup) throw new Error(`content/index.json: «${dup}» указан дважды`);
  return ids;
}
