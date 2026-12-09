#!/usr/bin/env node
/* Проверка контента: node tools/validate.mjs
   Читает content/index.json и все файлы content/texts/*.json теми же правилами, что и приложение. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeText, normalizeIndex } from '../js/schema.js';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'content');
const read = f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
let bad = 0;
const fail = msg => { bad++; console.error('✗ ' + msg); };

let ids = [];
try { ids = normalizeIndex(read('index.json')); } catch (e) { fail(e.message); }

for (const id of ids) {
  try {
    const t = normalizeText(id, read(`texts/${id}.json`));
    console.log(`✓ ${id}: ${t.lvl}, ${t.kind === 'd' ? 'диалог' : 'рассказ'}, реплик ${t.lines.length}, сцен ${t.sc.length}, слов ${t.kw.length}`);
  } catch (e) { fail(`content/texts/${id}.json: ${e.message}`); }
}
for (const f of fs.readdirSync(path.join(dir, 'texts'))) {
  if (f.endsWith('.json') && !ids.includes(f.slice(0, -5))) fail(`content/texts/${f} не указан в content/index.json, приложение его не покажет`);
}
console.log(bad ? `\nНайдено ошибок: ${bad}` : `\nВсё в порядке, текстов: ${ids.length}`);
process.exit(bad ? 1 : 0);
