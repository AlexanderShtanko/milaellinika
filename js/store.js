/* Настройки, прогресс и колода фраз. Всё хранится в localStorage этого браузера. */
import { day } from './util.js';

const KEY = 'mila-v1';   // не менять: под этим ключом лежит сохранённый прогресс
export const S = {lvl:'all',kind:'all',theme:'',kwOpen:true,kwHide:false,rate:0.9,trans:'tap',voice:'',gap:1.5,reps:1,prog:{},deck:[],words:{},daily:{newN:8,days:{}}};
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}

export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

/* Прогресс по шагам текста. */
export function markDone(id, mode) { (S.prog[id] = S.prog[id] || {})[mode] = day(); save(); }
export const isDone = (id, mode) => !!(S.prog[id] && S.prog[id][mode]);

/* Колода интервального повторения. */
export const IV = [1, 2, 4, 8, 16, 32];   // интервалы в днях по «коробкам»
export const due = () => S.deck.filter(c => c.due <= day());
export const inDeck = el => S.deck.some(c => c.el === el);
export function addCard(el, ru) { if (!inDeck(el)) { S.deck.push({el, ru, box: 0, due: day()}); save(); } }
