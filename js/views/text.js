/* Страница текста: шаги «Слушать», «Повторять», «Роль», «Перевод → речь», «Говорить»,
   сюжет в картинках, ключевые слова и плеер внизу. */
import { $, app, esc, pad } from '../util.js';
import { art } from '../art.js';
import { S, save, markDone, addCard, inDeck, savePos, finishPos } from '../store.js';
import { T, modesFor } from '../content.js';
import { P, say, wait, stop, beep, voiceOpts, hasVoices, setOnStop } from '../player.js';
import * as SR from '../speech.js';

export const MODES={listen:'Слушать',shadow:'Повторять за диктором',role:'Сыграть роль',tr:'Перевод → речь',speak:'Говорить'};
const HINT={
listen:'Сначала послушайте с переводом, потом без него. Нажмите на перевод, чтобы открыть его. Кнопка ▶ у реплики проигрывает только её.',
shadow:'Диктор говорит фразу, затем жёлтая полоса показывает паузу: повторите вслух с той же интонацией и темпом. Не смотрите в перевод.',
role:'Выберите роль. Реплики собеседника звучат сами, на вашей — видите только русский смысл: скажите по-гречески вслух, затем откройте и сверьтесь.',
roleMic:'Выберите роль. Реплики собеседника звучат сами, на вашей — видите только русский смысл. Нажмите 🎤 и скажите реплику по-гречески: приложение сравнит её с оригиналом и покажет, какие слова совпали.',
tr:'Обратный перевод: видите русскую фразу, говорите её по-гречески вслух, открываете оригинал и честно оцениваете себя.',
speak:'Главный этап: свободная речь. Повторите ключевые фразы, затем выполните задание под таймер и ответьте на вопросы. Говорите вслух, а не про себя.'};

/* Состояние открытого текста: шаг, текущая реплика, роль, оценки и открытые фразы. */
/* cur.sr — попытка распознавания на текущей реплике: {i, st:'listen'|'done', res, err}. */
/* cur.back — реплика, с которой продолжаем после возвращения: над ней стоит пометка «Вы остановились здесь». */
const fresh=(id,mode='listen',me='A')=>({id,mode,i:0,me,score:[],shown:new Set(),tq:[],stage:0,sr:null,back:-1});
let cur=fresh(null);
export const isOpen=()=>!!cur.id;
export const playerMode=()=>['listen','shadow','role'].includes(cur.mode);

export function openText(id){
 const t=T(id);if(!t){location.hash='home';return}
 const p=S.pos[id];restore(id,p&&modesFor(t).includes(p.mode)?p.mode:'listen');
 renderText();toBack();
}
/* Запоминает место в текущем шаге; вызывается при каждом движении по тексту. */
function keep(){
 const {i,me,score,shown,tq,mode}=cur;
 const st={i};
 if(mode==='role')Object.assign(st,{me,shown:[...shown]});
 if(mode==='tr')Object.assign(st,{score:[...score],shown:[...shown],tq});
 savePos(cur.id,mode,i>0||shown.size||tq.length||me!=='A'?st:null);
}
/* Открывает шаг на сохранённом месте. Текст мог измениться, поэтому номера реплик проверяются. */
function restore(id,mode){
 const n=T(id).lines.length,p=S.pos[id],st=p&&p.m[mode];cur=fresh(id,mode);
 if(!st)return;
 const ok=k=>Number.isInteger(k)&&k>=0&&k<n;
 cur.i=ok(st.i)?st.i:0;if(st.me==='B')cur.me='B';
 cur.shown=new Set((st.shown||[]).filter(ok));cur.score=(st.score||[]).slice(0,n);cur.tq=(st.tq||[]).filter(ok);
 if(cur.tq.length&&!cur.tq.includes(cur.i))cur.i=cur.tq[0];
 if(cur.i>0)cur.back=cur.i;
}
function toBack(){if(cur.back<0)return;setActive(cur.back,true)}
function dropBack(){cur.back=-1;const e=$('#back');if(e)e.remove()}
function settingsHtml(){
 const o=(arr,val)=>arr.map(([v,l])=>`<option value="${v}"${String(val)===String(v)?' selected':''}>${l}</option>`).join('');
 return `<div class="set">
 <label>Скорость <select id="rate">${o([[0.7,'0,7'],[0.8,'0,8'],[0.9,'0,9'],[1,'1,0'],[1.1,'1,1']],S.rate)}</select></label>
 ${['listen','shadow','role'].includes(cur.mode)?`<label>Перевод <select id="trans">${o([['show','показывать'],['tap','по нажатию'],['hide','скрыть']],S.trans)}</select></label>`:''}
 ${cur.mode==='shadow'?`<label>Пауза <select id="gap">${o([[1,'×1'],[1.5,'×1,5'],[2,'×2']],S.gap)}</select></label><label>Повторов <select id="reps">${o([[1,'1'],[2,'2']],S.reps)}</select></label>`:''}
 <label>Голос <select id="voice">${voiceOpts()}</select></label></div>
 <div class="warn" id="nov" ${hasVoices()?'hidden':''}>Греческий голос не найден, озвучка может звучать с акцентом или молчать. Лучшие голоса: в браузере Edge (Microsoft Athina / Nestoras Online). Windows: Параметры → Время и язык → Речь → Добавить голоса → Ελληνικά. macOS: Настройки → Универсальный доступ → Устная речь → Системный голос → Управлять голосами → Greek (Melina). На iPhone и Android греческий голос обычно уже есть.</div>`;
}
const scEnd=(t,k)=>k+1<t.sc.length?t.sc[k+1][0]:t.lines.length;
const scRange=(t,k)=>{const a=t.sc[k][0]+1,b=scEnd(t,k);const w=t.kind==='d'?'реплик':'фраз';return a===b?w+'а '+a:w+'и '+a+'–'+b};
const scArt=(t,k)=>art(t.id,'s'+(k+1));
const scPic=(t,k,e)=>{const a=scArt(t,k);return a?`<span class="pic">${a}</span>`:`<span class="e" aria-hidden="true">${e}</span>`};
function stripHtml(t){return `<h2><span class="e" aria-hidden="true">🖼️</span>Сюжет в картинках</h2><div class="strip" style="--c:${t.c}">${t.sc.map(([i,e,ru],k)=>`<button class="sc${scArt(t,k)?' has-art':''}" style="--c:${t.c}" data-act="scene" data-i="${i}">${scPic(t,k,e)}<span class="n">${k+1}. ${scRange(t,k)}</span><span class="t">${esc(ru)}</span></button>`).join('')}</div>`}
function kwHtml(t){
 return `<details class="panel${S.kwHide?' kwhide':''}" id="kwd" ${S.kwOpen?'open':''}><summary><span class="e" aria-hidden="true">🔤</span>&nbsp;Ключевые слова (${t.kw.length})</summary>
 <div class="kwg">${t.kw.map(([el,ru],k)=>`<div class="kw"><button class="pl" data-act="saykw" data-k="${k}" aria-label="Прослушать слово">▶</button><div><div class="el" lang="el">${esc(el)}</div><div class="ru">${esc(ru)}</div></div><button class="add${inDeck(el)?' in':''}" data-act="addkw" data-k="${k}" aria-label="Добавить слово в колоду повторения" title="В колоду повторения">${inDeck(el)?'✓':'+'}</button></div>`).join('')}</div>
 <div class="row" style="margin-top:12px"><button class="btn ghost sm" data-act="kwhide">${S.kwHide?'Показать перевод':'Проверить себя: скрыть перевод'}</button><button class="btn ghost sm" data-act="addallkw">Все слова в повторение</button></div></details>`}
function lineHtml(t,l,i){
 const [sp,el,ru]=l;const mine=cur.mode==='role'&&sp===cur.me;
 const hid=(cur.mode==='tr'||mine)&&!cur.shown.has(i);
 const cls=['ln',sp==='B'?'spB':'',i===cur.i&&cur.mode!=='listen'&&cur.mode!=='shadow'?'act':'',hid?'hid':'',(cur.mode==='tr'||mine)?'force':''].join(' ');
 let ctl='';
 if(cur.mode==='tr'&&i===cur.i&&cur.stage<2){
  ctl=cur.shown.has(i)?`<div class="ctl"><span class="say">Как получилось?</span><button class="btn sm g-ok" data-act="grade" data-g="ok">Получилось</button><button class="btn sm sun" data-act="grade" data-g="mid">Почти</button><button class="btn sm g-no" data-act="grade" data-g="no">Не получилось</button></div>`
  :`<div class="ctl"><span class="say">Скажите это по-гречески вслух, затем откройте.</span><button class="btn sm" data-act="reveal" data-i="${i}">Показать и послушать</button></div>`}
 if(cur.mode==='role'&&mine&&i===cur.i&&P.playing){
  ctl=roleCtl(i)}
 const g=cur.mode==='tr'&&cur.score[i]?`<span class="mark ${cur.score[i]}">${{ok:'✓ получилось',mid:'≈ почти',no:'✗ повторить'}[cur.score[i]]}</span>`:'';
 const sk=t.sc.findIndex(x=>x[0]===i);const scn=sk>=0?`<div class="scn" style="--c:${t.c}">${scPic(t,sk,t.sc[sk][1])}<span>${esc(t.sc[sk][2])}</span></div>`:'';
 const bk=i===cur.back?`<div class="backto" id="back"><span>📍 Вы остановились здесь</span><button class="btn ghost sm" data-act="restart">Начать шаг сначала</button></div>`:'';
 return `${scn}${bk}<div class="${cls}" data-i="${i}">${sp?`<div class="who">${esc(t.sp[sp])}${mine?' · вы':''}</div>`:''}
 <div><p class="el" lang="el">${srDone(i)?srWords(cur.sr.res):esc(el)}</p><p class="ru">${esc(ru)}</p>${g}</div>
 <button class="pl" data-act="one" data-i="${i}" aria-label="Прослушать реплику">▶</button>${ctl}<span class="gap"></span></div>`;
}
/* ---------- «Роль»: своя реплика с распознаванием речи или без него ---------- */
const srDone=i=>cur.mode==='role'&&cur.sr&&cur.sr.i===i&&cur.sr.st==='done'&&cur.sr.res;
const srWords=r=>r.words.map(([w,ok])=>`<span class="${ok?'w-ok':'w-no'}">${esc(w)}</span>`).join(' ');
const SR_ERR={nospeech:'Ничего не расслышал. Нажмите 🎤 и говорите сразу после сигнала, чуть громче.',network:'Распознавание речи не отвечает (нужен интернет). Скажите реплику вслух и откройте её для сверки.',denied:'Микрофон недоступен: разрешите его для этого сайта в настройках браузера. Пока можно сверяться по-старому: скажите вслух и откройте реплику.',other:'Не удалось включить распознавание речи. Скажите реплику вслух и откройте её для сверки.'};
function roleCtl(i){
 const sr=cur.sr&&cur.sr.i===i?cur.sr:null;
 const reveal=cur.shown.has(i)?'':`<button class="btn sm ghost" data-act="reveal" data-i="${i}">Показать и послушать</button>`;
 const go=`<button class="btn sm sun" data-act="go">Дальше ▸</button>`;
 if(sr&&sr.st==='listen')return `<div class="ctl"><span class="say"><span class="rec-dot" aria-hidden="true"></span> Слушаю… говорите по-гречески. Паузы не страшны: когда закончите, нажмите «Готово».</span><span class="live" id="srlive" lang="el" aria-live="polite"></span><button class="btn sm" data-act="srstop">■ Готово</button></div>`;
 const mic=SR.available()?`<button class="btn sm" data-act="rec" data-i="${i}">🎤 ${sr?'Ещё раз':'Сказать'}</button>`:'';
 if(sr&&sr.res){const p=Math.round(sr.res.score*100);const k=p>=85?'ok':p>=60?'mid':'no';
  return `<div class="ctl srres"><span class="say"><span class="mark ${k}">${{ok:'✓ Отлично',mid:'≈ Почти',no:'✗ Попробуйте ещё'}[k]} · совпало ${p}%</span><br>Услышано: <span lang="el">«${esc(sr.res.heard)}»</span>. Зелёные слова прозвучали, красные — пропущены или сказаны иначе.</span>${mic}<button class="btn sm ghost" data-act="sayln" data-i="${i}">▶ Как правильно</button>${go}</div>`}
 const err=sr&&sr.err?`<span class="say warn-t">${SR_ERR[sr.err]||SR_ERR.other}</span>`:'';
 return `<div class="ctl">${err}<span class="say">Ваша реплика: скажите вслух по-гречески${mic?', нажав 🎤':''}.</span>${mic}${reveal}${go}</div>`;
}
async function recLine(i){
 if(window.speechSynthesis)speechSynthesis.cancel();
 const s={i,st:'listen'};cur.sr=s;renderText();setActive(i);status('Слушаю…');
 const out=await SR.listen(txt=>{const e=$('#srlive');if(e)e.textContent=txt});
 if(cur.sr!==s)return;
 cur.sr=out.error?{i,st:'done',err:out.error}:{i,st:'done',res:SR.compare(tx().lines[i][1],out.alts)};
 if(cur.sr.res)cur.shown.add(i);
 renderText();setActive(i);status('Ваша очередь: скажите реплику вслух');
}
function renderText(){
 const t=T(cur.id);const ms=modesFor(t);if(!ms.includes(cur.mode))cur.mode='listen';
 let body='';
 if(cur.mode==='speak')body=speakHtml(t);
 else{
  if(cur.mode==='listen'||cur.mode==='shadow')body+=stripHtml(t)+kwHtml(t);
  if(cur.mode==='role')body+=`<div class="row" style="margin-bottom:10px"><span style="color:var(--mute)">Ваша роль:</span>${Object.entries(t.sp).map(([k,n])=>`<button class="chip${cur.me===k?' on':''}" data-act="me" data-v="${k}">${esc(n)}</button>`).join('')}</div>`;
  if(cur.mode==='tr'&&cur.stage===2){const c=k=>cur.score.filter(x=>x===k).length;
   body+=`<div class="panel res"><b>Итог:</b> получилось ${c('ok')}, почти ${c('mid')}, не получилось ${c('no')} из ${t.lines.length}. ${c('no')+c('mid')?'Повторите отмеченные фразы ещё раз или пройдите текст заново завтра.':'Отлично! Переходите к шагу «Говорить».'}<div class="row" style="margin-top:10px"><button class="btn" data-act="trreset">Пройти заново</button>${c('no')+c('mid')?'<button class="btn ghost" data-act="trweak">Только трудные</button>':''}</div></div>`}
  body+=`<div class="lines ${cur.mode==='tr'?'':'tr-'+S.trans}">${t.lines.map((l,i)=>(cur.mode==='tr'&&cur.tq.length&&!cur.tq.includes(i))?'':lineHtml(t,l,i)).join('')}</div>`;
 }
 app.innerHTML=`<a class="back" href="#home">← Все тексты</a>
 <div class="cov" style="--c:${t.c}">${art(t.id,'cover')?`<div class="pic">${art(t.id,'cover')}</div>`:`<div class="art" aria-hidden="true">${t.ico}</div>`}
 <div class="row"><span class="tag ${t.lvl==='B2'?'b2':''}">${t.lvl}</span><small>${t.kind==='d'?'Диалог':'Рассказ'} · ${esc(t.topic)}</small></div>
 <h1 lang="el">${esc(t.el)}</h1><p class="sub">${esc(t.ru)}</p></div>
 <div class="modes" role="tablist">${ms.map((m,k)=>`<button class="chip${cur.mode===m?' on':''}" role="tab" aria-selected="${cur.mode===m}" data-act="mode" data-v="${m}">${k+1}. ${MODES[m]}${S.prog[t.id]&&S.prog[t.id][m]?' ✓':''}</button>`).join('')}</div>
 <p class="hint">${HINT[cur.mode==='role'&&SR.available()?'roleMic':cur.mode]}</p>${settingsHtml()}${body}`;
 $('#player').hidden=!['listen','shadow','role'].includes(cur.mode);
 updPlayer();
}
function setActive(k,instant){document.querySelectorAll('.ln').forEach(e=>e.classList.toggle('act',+e.dataset.i===k));const e=document.querySelector(`.ln[data-i="${k}"]`);if(e)e.scrollIntoView({block:'center',behavior:instant||matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})}
function updPlayer(){const b=$('#pbtn'),st=$('#pst');if(!b||!cur.id)return;const t=T(cur.id);if(!t)return;
 b.textContent=P.playing?'⏸ Стоп':(cur.i>0?'▶ Продолжить':'▶ Начать');
 if(!st.dataset.lock)st.textContent=`Реплика ${Math.min(cur.i+1,t.lines.length)} из ${t.lines.length}`}
function status(s){const st=$('#pst');if(st){st.textContent=s}}
function gapBar(k,sec){const g=document.querySelector(`.ln[data-i="${k}"] .gap`);if(!g)return;g.style.transition='none';g.style.width='0';void g.offsetWidth;g.style.transition=`width ${sec}s linear`;g.style.width='100%'}
async function playFrom(i){
 const t=T(cur.id);stop();dropBack();const tok=P.run;P.playing=true;updPlayer();
 for(let k=i;k<t.lines.length;k++){
  cur.i=k;keep();const [sp,el]=t.lines[k];
  if(cur.mode==='role'&&sp===cur.me){renderText();setActive(k);status('Ваша очередь: скажите реплику вслух');
   await new Promise(r=>{P.nextRes=r});if(tok!==P.run)return;continue}
  setActive(k);updPlayer();
  const reps=cur.mode==='shadow'?S.reps:1;
  for(let r=0;r<reps;r++){
   status(cur.mode==='shadow'?'Слушайте…':`Реплика ${k+1} из ${t.lines.length}`);
   const d=await say(el);if(tok!==P.run)return;
   if(cur.mode==='shadow'){const g=d*S.gap+0.7;gapBar(k,g);status('Повторите вслух!');await wait(g*1000);if(tok!==P.run)return}
   else await wait(cur.mode==='role'?250:450);
   if(tok!==P.run)return;
  }
 }
 P.playing=false;cur.i=0;markDone(t.id,cur.mode);finishPos(t.id,cur.mode,modesFor(t));renderText();status('Готово! Шаг отмечен как пройденный.');
}

/* ---------- speak mode ---------- */
let tmr=null;
function speakHtml(t){
 return `${kwHtml(t)}<h2>Ключевые фразы</h2><div class="panel">${t.ph.map(([el,ru],k)=>`<div class="ph"><button class="pl" data-act="sayph" data-k="${k}" aria-label="Прослушать">▶</button><div><div class="el" lang="el">${esc(el)}</div><div class="ru">${esc(ru)}</div></div><button class="add${inDeck(el)?' in':''}" data-act="add" data-k="${k}">${inDeck(el)?'✓ в колоде':'+ в колоду'}</button></div>`).join('')}
 <div class="row" style="margin-top:10px"><button class="btn ghost sm" data-act="addall">Добавить все в повторение</button></div></div>
 <h2>Задание для говорения</h2><div class="panel"><p style="margin-top:0">${esc(t.task)}</p>
 <p class="hint">Постарайтесь использовать фразы выше. Говорите без остановки до конца таймера; если не знаете слово — опишите его другими словами.</p>
 <div class="timer" id="tm">0:00</div><div class="row"><button class="btn" data-act="tm" data-s="60">1 минута</button><button class="btn" data-act="tm" data-s="120">2 минуты</button><button class="btn ghost" data-act="tmstop">Стоп</button></div></div>
 <h2><span class="e" aria-hidden="true">🖼️</span>Пересказ по картинкам</h2><p class="hint">Расскажите ${t.kind==='d'?'содержание диалога':'историю'} по-гречески, глядя только на картинки. На каждую картинку 1–2 предложения. Нажмите на картинку, чтобы услышать её часть текста.</p>
 <div class="strip">${t.sc.map(([i,e,ru],k)=>`<button class="sc${scArt(t,k)?' has-art':''}" style="--c:${t.c}" data-act="scsay" data-k="${k}">${scPic(t,k,e)}<span class="n">${k+1}</span><span class="t">${esc(ru)}</span></button>`).join('')}</div>
 <h2>Вопросы для обсуждения</h2><div class="panel tr-tap">${t.q.map(([el,ru],k)=>`<div class="ph"><button class="pl" data-act="sayq" data-k="${k}" aria-label="Прослушать вопрос">▶</button><div><div class="el" lang="el">${esc(el)}</div><div class="ru">${esc(ru)}</div></div><span></span></div>`).join('')}
 <p class="hint">Ответьте на каждый вопрос вслух 3–5 предложениями: мнение, причина, пример. Перевод открывается нажатием.</p></div>`;
}
function startTimer(sec){clearInterval(tmr);let left=sec;const el=$('#tm');const show=()=>{if(el)el.textContent=`${Math.floor(left/60)}:${pad(left%60)}`};show();
 tmr=setInterval(()=>{left--;show();if(left<=0){clearInterval(tmr);beep();markDone(cur.id,'speak');finishPos(cur.id,'speak',modesFor(tx()));const b=document.querySelector('[data-act="mode"][data-v="speak"]');if(b&&!b.textContent.includes('✓'))b.textContent+=' ✓'}},1000)}
export const stopTimer=()=>clearInterval(tmr);
/* «Дальше» в шаге «Роль»: отпускает паузу, в которой приложение ждёт реплику ученика. */
export function advance(){SR.abort();cur.sr=null;if(P.nextRes){const r=P.nextRes;P.nextRes=null;r();return true}return false}
setOnStop(()=>{SR.abort();cur.sr=null;updPlayer()});

const tx=()=>T(cur.id);
export const actions={
 mode(b){stop();stopTimer();restore(cur.id,b.dataset.v);keep();renderText();toBack()},
 restart(){stop();cur=fresh(cur.id,cur.mode,cur.me);keep();renderText();window.scrollTo(0,0)},
 me(b){stop();cur=fresh(cur.id,'role',b.dataset.v);keep();renderText()},
 one(b){const i=+b.dataset.i;stop();if(cur.mode!=='tr'){cur.i=i;dropBack();keep()}if(playerMode()&&cur.mode!=='role')setActive(i);updPlayer();say(tx().lines[i][1])},
 play(){if(P.playing){stop();updPlayer()}else playFrom(cur.i>=tx().lines.length?0:cur.i)},
 prev(){step(-1)},
 next(){step(1)},
 reveal(b){const i=+b.dataset.i;cur.shown.add(i);cur.back=-1;keep();renderText();setActive(i);say(tx().lines[i][1])},
 go(){advance()},
 rec(b){recLine(+b.dataset.i)},
 srstop(){SR.finish()},
 sayln(b){say(tx().lines[+b.dataset.i][1])},
 grade(b){const t=tx();cur.score[cur.i]=b.dataset.g;const order=cur.tq.length?cur.tq:t.lines.map((_,k)=>k);const p=order.indexOf(cur.i);
  if(p+1<order.length){cur.i=order[p+1];cur.back=-1;keep();renderText();setActive(cur.i)}else{cur.stage=2;cur.i=-1;markDone(t.id,'tr');finishPos(t.id,'tr',modesFor(t));renderText();window.scrollTo(0,0)}},
 trreset(){cur=fresh(cur.id,'tr');keep();renderText()},
 trweak(){cur.tq=tx().lines.map((_,k)=>k).filter(k=>cur.score[k]!=='ok');cur.i=cur.tq[0];cur.shown=new Set();cur.tq.forEach(k=>delete cur.score[k]);cur.stage=0;keep();renderText()},
 sayph(b){say(tx().ph[+b.dataset.k][0])},
 sayq(b){say(tx().q[+b.dataset.k][0])},
 add(b){const [el,ru]=tx().ph[+b.dataset.k];addCard(el,ru);b.classList.add('in');b.textContent='✓ в колоде'},
 addall(b){tx().ph.forEach(([el,ru])=>addCard(el,ru));b.closest('.panel').querySelectorAll('.add').forEach(x=>{x.classList.add('in');x.textContent='✓ в колоде'})},
 saykw(b){say(tx().kw[+b.dataset.k][0])},
 addkw(b){const [el,ru]=tx().kw[+b.dataset.k];addCard(el,ru);b.classList.add('in');b.textContent='✓'},
 addallkw(b){tx().kw.forEach(([el,ru])=>addCard(el,ru));b.closest('.panel').querySelectorAll('.add').forEach(x=>{x.classList.add('in');x.textContent='✓'})},
 kwhide(b){S.kwHide=!S.kwHide;save();const d=$('#kwd');d.classList.toggle('kwhide',S.kwHide);d.querySelectorAll('.ru.on').forEach(x=>x.classList.remove('on'));b.textContent=S.kwHide?'Показать перевод':'Проверить себя: скрыть перевод'},
 scene(b){const i=+b.dataset.i;if(P.playing){stop();cur.i=i;playFrom(i)}else{cur.i=i;dropBack();keep();setActive(i);updPlayer()}},
 scsay(b){const t=tx();const k=+b.dataset.k;stop();const tok=P.run;(async()=>{for(let i=t.sc[k][0];i<scEnd(t,k);i++){await say(t.lines[i][1]);if(tok!==P.run)return;await wait(300);if(tok!==P.run)return}})()},
 tm(b){startTimer(+b.dataset.s)},
 tmstop(){stopTimer()},
};
function step(d){const t=tx();const was=P.playing;stop();cur.i=Math.max(0,Math.min(t.lines.length-1,cur.i+d));dropBack();keep();if(was)playFrom(cur.i);else{if(cur.mode==='role')renderText();setActive(cur.i);updPlayer()}}

/* Читают без озвучки: открытый перевод тоже отмечает место в шагах «Слушать» и «Повторять». */
export function readAt(i){if(P.playing||!['listen','shadow'].includes(cur.mode))return;cur.i=i;keep();updPlayer()}

/* Выпадающие списки настроек; ключ совпадает с id элемента <select>. */
export const settings={
 rate(v){S.rate=+v;save()},
 trans(v){S.trans=v;save();renderText()},
 gap(v){S.gap=+v;save()},
 reps(v){S.reps=+v;save()},
 voice(v){S.voice=v;save()},
};
