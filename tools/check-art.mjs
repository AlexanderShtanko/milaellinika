#!/usr/bin/env node
/* Проверка иллюстраций: node tools/check-art.mjs
   Для каждого текста из content/index.json смотрит art/<id>.svg: есть ли обложка (cover)
   и по картинке на каждую сцену (s1…sN), и существуют ли в art/lib.svg все детали, на которые ссылается файл.
   Отсутствующая картинка не ошибка (приложение покажет эмодзи), а предупреждение. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeText, normalizeIndex } from '../js/schema.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let bad = 0, warn = 0;
const fail = m => { bad++; console.error('✗ ' + m); };
const note = m => { warn++; console.warn('! ' + m); };

const lib = read('art/lib.svg');
const libIds = new Set([...lib.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
const wellFormed = (s, f) => {
  if (/<!--(?:(?!-->)[\s\S])*--(?!>)/.test(s)) fail(`${f}: в комментарии <!-- … --> нельзя писать два дефиса подряд`);
  if (!/^\s*<svg[\s>]/.test(s) || !/<\/svg>\s*$/.test(s)) fail(`${f}: файл должен начинаться с <svg …> и заканчиваться </svg>`);
};
wellFormed(lib, 'art/lib.svg');

for (const id of normalizeIndex(JSON.parse(read('content/index.json')))) {
  let t; try { t = normalizeText(id, JSON.parse(read(`content/texts/${id}.json`))); } catch { continue; }
  const f = `art/${id}.svg`;
  if (!fs.existsSync(path.join(root, f))) { note(`${id}: нет ${f}, будут эмодзи`); continue; }
  const s = read(f); wellFormed(s, f);
  const keys = [...s.matchAll(/<symbol\s+id="([^"]+)"/g)].map(m => m[1]);
  const need = ['cover', ...t.sc.map((_, k) => 's' + (k + 1))];
  const miss = need.filter(k => !keys.includes(k)), extra = keys.filter(k => !need.includes(k));
  if (miss.length) note(`${f}: нет картинок ${miss.join(', ')} (сцен в тексте: ${t.sc.length})`);
  if (extra.length) note(`${f}: лишние картинки ${extra.join(', ')}, в тексте их не показать`);
  const refs = [...new Set([...s.matchAll(/href="#([^"]+)"/g)].map(m => m[1]))];
  const unknown = refs.filter(r => !libIds.has(r));
  if (unknown.length) fail(`${f}: в art/lib.svg нет деталей ${unknown.map(r => '#' + r).join(', ')}`);
  if (!miss.length && !unknown.length) console.log(`✓ ${id}: обложка и ${t.sc.length} сцен`);
}
console.log(`\nОшибок: ${bad}, предупреждений: ${warn}`);
process.exit(bad ? 1 : 0);
