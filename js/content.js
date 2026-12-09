/* Загрузка текстов. Контент лежит отдельно от кода:
     content/index.json        список текстов в порядке показа
     content/texts/<id>.json   один диалог или рассказ
   Как добавить новый текст, описано в docs/adding-texts.md. */
import { normalizeText, normalizeIndex } from './schema.js';

const BASE = new URL('../content/', import.meta.url);

export let TEXTS = [];      // загруженные тексты в порядке из index.json
export let PROBLEMS = [];   // [{id, msg}] тексты, которые не удалось загрузить

export const T = id => TEXTS.find(t => t.id === id);
export const modesFor = t => t.kind === 'd' ? ['listen', 'shadow', 'role', 'tr', 'speak'] : ['listen', 'shadow', 'tr', 'speak'];

async function getJson(path) {
  const r = await fetch(new URL(path, BASE));
  if (!r.ok) throw new Error(`файл не найден (${r.status})`);
  try { return JSON.parse(await r.text()); } catch (e) { throw new Error('ошибка в JSON: ' + e.message); }
}

/* Тексты небольшие (5–11 КБ), поэтому загружаются все сразу и параллельно.
   Сломанный файл не роняет приложение: он попадает в PROBLEMS, остальные тексты работают. */
export async function loadContent() {
  const ids = normalizeIndex(await getJson('index.json'));
  const res = await Promise.allSettled(ids.map(async id => normalizeText(id, await getJson(`texts/${id}.json`))));
  TEXTS = res.filter(r => r.status === 'fulfilled').map(r => r.value);
  PROBLEMS = res.map((r, i) => r.status === 'rejected' ? {id: ids[i], msg: r.reason.message} : null).filter(Boolean);
}
