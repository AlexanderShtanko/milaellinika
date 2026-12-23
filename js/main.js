/* Точка входа: загрузка текстов, маршруты по location.hash и раздача событий по экранам.
   Кнопки помечены data-act="имя"; обработчик с таким именем лежит в actions своего экрана. */
import { $, app, esc } from './util.js';
import { S, save } from './store.js';
import { initTheme, toggleTheme } from './theme.js';
import { loadContent, TEXTS } from './content.js';
import { loadArt } from './art.js';
import { initVoices, stop } from './player.js';
import * as homeView from './views/home.js';
import * as textView from './views/text.js';
import * as reviewView from './views/review.js';
import * as dailyView from './views/daily.js';
import { method } from './views/method.js';

const actions = {theme: toggleTheme, ...homeView.actions, ...textView.actions, ...reviewView.actions, ...dailyView.actions};
const settings = {...textView.settings, ...dailyView.settings};

function route() {
  stop(); textView.stopTimer(); dailyView.leave();
  window.scrollTo(0, 0);   // до отрисовки: текст сам прокручивается к месту остановки
  const h = location.hash.slice(1);
  if (h.startsWith('t-')) textView.openText(h.slice(2));
  else if (h === 'review') reviewView.review(true);
  else if (h === 'daily') dailyView.daily();
  else if (h === 'method') method();
  else homeView.home();
}

function bindEvents() {
  document.addEventListener('change', e => { const fn = settings[e.target.id]; if (fn) fn(e.target.value); });
  document.addEventListener('click', e => {
    const ru = e.target.closest('.tr-tap .ru,.kwhide .kw .ru'); if (ru) { ru.classList.toggle('on'); const ln = ru.closest('.ln'); if (ln && ru.classList.contains('on')) textView.readAt(+ln.dataset.i); return; }
    const b = e.target.closest('[data-act]'); if (!b) return;
    const fn = actions[b.dataset.act]; if (fn) fn(b, e);
  });
  document.addEventListener('toggle', e => { if (e.target.id === 'kwd') { S.kwOpen = e.target.open; save(); } }, true);
  document.addEventListener('keydown', e => {
    if (!textView.isOpen() || !location.hash.startsWith('#t-') || /SELECT|INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === ' ' && textView.playerMode()) { e.preventDefault(); if (!textView.advance()) $('#pbtn').click(); }
  });
}

async function boot() {
  initTheme();
  initVoices();
  bindEvents();
  try { await loadContent(); }
  catch (e) {
    app.innerHTML = `<div class="warn"><b>Не удалось загрузить тексты.</b><br>${esc(e.message)}<br>Если вы открыли index.html прямо с диска, запустите в папке проекта локальный сервер <code>python3 -m http.server</code> и откройте <code>http://localhost:8000</code>.</div>`;
    return;
  }
  await loadArt(TEXTS.map(t => t.id)).catch(e => console.warn(e));
  addEventListener('hashchange', route);
  route();
}
boot();
