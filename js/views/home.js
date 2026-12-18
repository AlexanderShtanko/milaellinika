/* Главная: счётчики, фильтры и карточки текстов. */
import { $, app, esc } from '../util.js';
import { S, save, due } from '../store.js';
import { TEXTS, PROBLEMS, modesFor } from '../content.js';
import { MODES } from './text.js';
import { art } from '../art.js';
import { streak, todaySec, todayDone, dueCount, learned } from './daily.js';

const cover=t=>{const a=art(t.id,'cover');return `<div class="cv${a?' has-art':''}" style="--c:${t.c}" aria-hidden="true">${a||t.ico}</div>`};

const doneCount=t=>modesFor(t).filter(m=>S.prog[t.id]&&S.prog[t.id][m]).length;

export function home(){
 const list=TEXTS.filter(t=>(S.lvl==='all'||t.lvl===S.lvl)&&(S.kind==='all'||t.kind===S.kind));
 const full=TEXTS.filter(t=>doneCount(t)===modesFor(t).length).length;
 const chip=(k,v,l)=>`<button class="chip${S[k]===v?' on':''}" data-act="f" data-k="${k}" data-v="${v}">${l}</button>`;
 app.innerHTML=`
 <h1>Тренируйте устный греческий</h1>
 <p class="sub">${TEXTS.length} текстов уровня B1–B2 с переводом, озвучкой, сюжетом в картинках и ключевыми словами. Каждый текст проходится в 4–5 шагов: от слушания до свободной речи.</p>
 <a class="dtile" href="#daily"><span class="e" aria-hidden="true">${todayDone()?'✅':'⏱️'}</span><span><b>Занятие дня · 15 минут на слова</b><small>${todayDone()?'Сегодня пройдено':`Сегодня ${Math.floor(todaySec()/60)} из 15 мин`}${dueCount()?` · на повторение ${dueCount()}`:''} · слов в работе ${learned()}</small></span>${streak()?`<span class="fire">🔥 ${streak()}</span>`:''}</a>
 <div class="today">
  <a href="#review"><b>Повторение фраз: ${due().length}</b><small>${S.deck.length?`всего в колоде ${S.deck.length}, на сегодня ${due().length}`:'Фразы добавляются из шага «Говорить»'}</small></a>
  <a href="#method"><b>Как заниматься</b><small>Метод и устройство приложения</small></a>
  <a href="#home" data-act="none"><b>Освоено: ${full} из ${TEXTS.length}</b><small>текст освоен, когда пройдены все шаги</small></a>
 </div>${PROBLEMS.length?`<div class="warn"><b>Не удалось загрузить ${PROBLEMS.length===1?'текст':'тексты'}:</b><ul style="margin:6px 0 0;padding-left:20px">${PROBLEMS.map(p=>`<li><code>content/texts/${esc(p.id)}.json</code>: ${esc(p.msg)}</li>`).join('')}</ul></div>`:''}
 <div class="row">${chip('lvl','all','Все уровни')}${chip('lvl','B1','B1')}${chip('lvl','B2','B2')}</div>
 <div class="row" style="margin:8px 0 14px">${chip('kind','all','Всё')}${chip('kind','d','Диалоги')}${chip('kind','s','Рассказы')}</div>
 <div class="grid">${list.map(t=>`<a class="card" href="#t-${t.id}">${cover(t)}<div class="bd">
  <div class="row"><span class="tag ${t.lvl==='B2'?'b2':''}">${t.lvl}</span><small style="color:var(--mute)">${t.kind==='d'?'Диалог':'Рассказ'} · ${esc(t.topic)}</small></div>
  <div class="el" lang="el">${esc(t.el)}</div><div class="ru">${esc(t.ru)}</div><div class="cnt">${t.kw.length} слов · ${t.sc.length} картинок</div>
  <div class="dots">${modesFor(t).map(m=>`<i class="${S.prog[t.id]&&S.prog[t.id][m]?'d':''}">${MODES[m].split(' ')[0]}</i>`).join('')}</div></div></a>`).join('')||'<p class="empty">Нет текстов с такими фильтрами.</p>'}</div>`;
 $('#player').hidden=true;
}


export const actions={
 none(b,e){e.preventDefault()},
 f(b){S[b.dataset.k]=b.dataset.v;save();home()},
};
