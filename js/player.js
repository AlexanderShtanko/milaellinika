/* Озвучка (speechSynthesis, голос el-GR) и общие примитивы воспроизведения:
   say() произносит фразу, wait() ждёт, stop() прерывает всё, что сейчас звучит или ждёт.
   Длинные сценарии проверяют P.run: если значение изменилось, их остановили. */
import { $, esc } from './util.js';
import { S } from './store.js';

const synth = window.speechSynthesis;
let voices = [];
let timers = [];
let onStop = () => {};

export const P = {run: 0, playing: false, nextRes: null};
export const setOnStop = fn => { onStop = fn; };

const vscore = v => (/natural|online|neural/i.test(v.name) ? 3 : 0) + (/google/i.test(v.name) ? 2 : 0) + (/premium|enhanced/i.test(v.name) ? 2 : 0);
const curVoice = () => voices.find(v => v.name === S.voice) || voices[0] || null;
export const hasVoices = () => voices.length > 0;
export const voiceOpts = () => voices.length ? voices.map(v => `<option value="${esc(v.name)}"${curVoice() === v ? ' selected' : ''}>${esc(v.name)}</option>`).join('') : '<option value="">голос по умолчанию</option>';

function loadVoices() {
  if (!synth) return;
  voices = synth.getVoices().filter(v => /^el/i.test(v.lang)).sort((a, b) => vscore(b) - vscore(a));
  const vs = $('#voice'); if (vs) vs.innerHTML = voiceOpts();
  const w = $('#nov'); if (w) w.hidden = voices.length > 0;
}
export function initVoices() { if (synth) { loadVoices(); synth.onvoiceschanged = loadVoices; setTimeout(loadVoices, 700); } }

/* Оценка длительности фразы в секундах, если синтезатор её не сообщил. */
const est = t => Math.max(1.2, t.length * 0.065 / S.rate);

/* Произносит текст; промис возвращает фактическую длительность в секундах. */
export function say(text) {
  return new Promise(res => {
    if (!synth) { res(est(text)); return; }
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text); u.lang = 'el-GR';
    const v = curVoice(); if (v) u.voice = v; u.rate = S.rate;
    let t0 = 0, done = false;
    const fin = () => { if (done) return; done = true; res(t0 ? (performance.now() - t0) / 1000 : est(text)); };
    u.onstart = () => { t0 = performance.now(); }; u.onend = fin; u.onerror = fin;
    timers.push(setTimeout(fin, est(text) * 2500 + 4000));
    synth.speak(u);
  });
}
export const wait = ms => new Promise(r => timers.push(setTimeout(r, ms)));

export function stop() {
  P.run++; timers.forEach(clearTimeout); timers = [];
  if (synth) synth.cancel();
  P.playing = false; P.nextRes = null;
  document.querySelectorAll('.gap').forEach(g => { g.style.transition = 'none'; g.style.width = '0'; });
  onStop();
}

export function beep() {
  try {
    const C = new (window.AudioContext || window.webkitAudioContext)();
    const o = C.createOscillator(), g = C.createGain();
    o.frequency.value = 660; g.gain.value = .08; o.connect(g); g.connect(C.destination); o.start(); o.stop(C.currentTime + .25);
  } catch (e) {}
}
