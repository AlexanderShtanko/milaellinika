/* Нарисованные иллюстрации: обложки и сцены «Сюжета в картинках».
     art/lib.svg     общая библиотека деталей (люди, лица, предметы, фоны)
     art/<id>.svg    картинки одного текста: <symbol id="cover"> и <symbol id="s1">, "s2", … по порядку сцен
   Файлы встраиваются в страницу одним скрытым <svg>, поэтому цвета из css/art.css
   действуют внутри картинок и меняются вместе с темой.
   Если картинки нет, приложение показывает эмодзи из content/texts/<id>.json.
   Как нарисовать картинку к новому тексту: docs/adding-art.md. */

const BASE = new URL('../art/', import.meta.url);
const NS = 'http://www.w3.org/2000/svg';
const have = new Set();

async function getSvg(name) {
  const r = await fetch(new URL(name, BASE));
  if (!r.ok) throw new Error(`${name}: ${r.status}`);
  const doc = new DOMParser().parseFromString(await r.text(), 'image/svg+xml');
  if (doc.querySelector('parsererror') || doc.documentElement.localName !== 'svg') throw new Error(`${name}: ошибка в SVG`);
  return doc.documentElement;
}

/* Загружает библиотеку и картинки всех текстов. Отсутствующие или сломанные файлы
   не мешают работе: для таких текстов останутся эмодзи. */
export async function loadArt(ids) {
  let host = document.getElementById('art-lib');
  if (!host) {
    host = document.createElementNS(NS, 'svg');
    host.id = 'art-lib'; host.setAttribute('aria-hidden', 'true'); host.setAttribute('focusable', 'false');
    document.body.prepend(host);
  }
  const defs = document.createElementNS(NS, 'defs');
  try {
    const lib = await getSvg('lib.svg');
    for (const d of lib.querySelectorAll(':scope > defs')) defs.append(...[...d.childNodes].map(n => document.importNode(n, true)));
  } catch (e) { console.warn('Иллюстрации отключены:', e.message); return; }
  const files = await Promise.allSettled(ids.map(id => getSvg(id + '.svg')));
  files.forEach((f, k) => {
    if (f.status !== 'fulfilled') return;
    const id = ids[k];
    for (const s of f.value.querySelectorAll('symbol[id]')) {
      const key = s.id;
      if (!/^(cover|s\d+)$/.test(key)) continue;
      const n = document.importNode(s, true);
      n.id = `art-${id}-${key}`;
      n.setAttribute('preserveAspectRatio', 'xMidYMid slice');
      defs.append(n);
      have.add(n.id);
    }
  });
  host.append(defs);
}

export const hasArt = (id, key) => have.has(`art-${id}-${key}`);

/* SVG-разметка картинки или '' если её нет. key: 'cover' или 's1', 's2', … */
export function art(id, key) {
  if (!hasArt(id, key)) return '';
  return `<svg class="art" aria-hidden="true" focusable="false"><use href="#art-${id}-${key}" width="100%" height="100%"/></svg>`;
}
