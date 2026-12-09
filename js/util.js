/* Мелкие помощники без состояния. */
export const $ = s => document.querySelector(s);
export const app = $('#app');
export const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const pad = n => String(n).padStart(2, '0');
/* Дата «сегодня + n дней» в виде ГГГГ-ММ-ДД (локальное время). */
export const day = (n = 0) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
