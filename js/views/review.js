/* Повторение фраз: колода с интервальным повторением. */
import { $, app, esc, day } from '../util.js';
import { S, save, due, IV } from '../store.js';
import { say, voiceOpts } from '../player.js';

let rq=[],rshow=false;
export function review(fresh){
 if(fresh){rq=due().map(c=>c.el);rshow=false}
 const c=S.deck.find(x=>x.el===rq[0]);
 app.innerHTML=`<a class="back" href="#home">← Все тексты</a><h1>Повторение фраз</h1>
 <p class="sub">Прочитайте смысл по-русски, скажите фразу по-гречески вслух, затем проверьте себя.</p>
 ${c?`<div class="panel flash"><div style="color:var(--mute);font-size:14px">Осталось: ${rq.length}</div><div class="ru">${esc(c.ru)}</div>
  <div class="el" lang="el">${rshow?esc(c.el):''}</div>
  <div class="row" style="justify-content:center;margin-top:18px">${rshow?`<button class="btn g-no" data-act="rv" data-g="0">Снова</button><button class="btn sun" data-act="rv" data-g="1">Трудно</button><button class="btn g-ok" data-act="rv" data-g="2">Легко</button><button class="btn ghost" data-act="rsay">▶</button>`:`<button class="btn" data-act="rshow">Показать и послушать</button>`}</div></div>`
 :`<div class="panel empty">${S.deck.length?'На сегодня всё повторено. Возвращайтесь завтра!':'Колода пуста. Откройте любой текст, шаг «Говорить», и добавьте фразы.'}</div>`}
 ${S.deck.length?`<details class="panel"><summary>Все фразы в колоде (${S.deck.length})</summary>${S.deck.map((d,k)=>`<div class="ph"><button class="pl" data-act="dsay" data-k="${k}" aria-label="Прослушать">▶</button><div><div class="el" lang="el">${esc(d.el)}</div><div class="ru">${esc(d.ru)} · <small>след. ${esc(d.due)}</small></div></div><button class="add" data-act="del" data-k="${k}">Удалить</button></div>`).join('')}</details>`:''}
 <div class="set"><label>Скорость <select id="rate">${[0.7,0.8,0.9,1,1.1].map(v=>`<option value="${v}"${S.rate==v?' selected':''}>${String(v).replace('.',',')}</option>`).join('')}</select></label><label>Голос <select id="voice">${voiceOpts()}</select></label></div>`;
 $('#player').hidden=true;
}
const top=()=>S.deck.find(x=>x.el===rq[0]);

export const actions={
 rshow(){rshow=true;review();const c=top();if(c)say(c.el)},
 rsay(){const c=top();if(c)say(c.el)},
 rv(b){const c=top();const g=+b.dataset.g;rq.shift();
  if(c){if(g===0){c.box=0;c.due=day();rq.push(c.el)}else if(g===1){c.due=day(1)}else{c.due=day(IV[Math.min(c.box,5)]);c.box=Math.min(c.box+1,5)}save()}
  rshow=false;review()},
 dsay(b){say(S.deck[+b.dataset.k].el)},
 del(b){const el=S.deck[+b.dataset.k].el;S.deck.splice(+b.dataset.k,1);rq=rq.filter(x=>x!==el);save();review()},
};
