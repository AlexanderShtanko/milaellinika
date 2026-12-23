/* Настройки, прогресс и колода фраз. Всё хранится в localStorage этого браузера. */
import { day } from './util.js';

const KEY = 'mila-v1';   // не менять: под этим ключом лежит сохранённый прогресс
export const S = {lvl:'all',kind:'all',theme:'',kwOpen:true,kwHide:false,rate:0.9,trans:'tap',voice:'',gap:1.5,reps:1,prog:{},deck:[],words:{},pos:{},daily:{newN:8,days:{}}};
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}

export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

/* Прогресс по шагам текста. */
export function markDone(id, mode) { (S.prog[id] = S.prog[id] || {})[mode] = day(); save(); }
export const isDone = (id, mode) => !!(S.prog[id] && S.prog[id][mode]);

/* Место, на котором остановились: pos[id] = {mode, at, m: {шаг: {i, …}}}.
   У каждого шага текста своё место; at — время последнего занятия, по нему выбирается «Продолжить» на главной. */
export function savePos(id, mode, st) {
  const p = S.pos[id] = S.pos[id] || {mode, at: 0, m: {}};
  p.mode = mode; p.at = Date.now();
  if (st) p.m[mode] = st; else delete p.m[mode];
  save();
}
/* Шаг пройден: в следующий раз предложим следующий непройденный, а если пройдены все, текст убирается из «Продолжить». */
export function finishPos(id, mode, modes) {
  const k = modes.indexOf(mode), next = [...modes.slice(k + 1), ...modes.slice(0, k)].find(m => !isDone(id, m));
  if (!next) { delete S.pos[id]; save(); return; }
  savePos(id, mode, null);
  S.pos[id].mode = next; save();
}
export const lastPos = () => Object.keys(S.pos).sort((a, b) => S.pos[b].at - S.pos[a].at);

/* Колода интервального повторения. */
export const IV = [1, 2, 4, 8, 16, 32];   // интервалы в днях по «коробкам»
export const due = () => S.deck.filter(c => c.due <= day());
export const inDeck = el => S.deck.some(c => c.el === el);
export function addCard(el, ru) { if (!inDeck(el)) { S.deck.push({el, ru, box: 0, due: day()}); save(); } }
