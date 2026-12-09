/* Светлая и тёмная тема: '' = как в системе, 'light', 'dark'. */
import { $ } from './util.js';
import { S, save } from './store.js';

const sysDark = () => matchMedia('(prefers-color-scheme: dark)').matches;
const isDark = () => S.theme ? S.theme === 'dark' : sysDark();

export function applyTheme() {
  if (S.theme) document.documentElement.dataset.theme = S.theme; else delete document.documentElement.dataset.theme;
  const b = $('#thm');
  if (b) { b.textContent = isDark() ? '☀️' : '🌙'; b.title = b.ariaLabel = isDark() ? 'Включить светлую тему' : 'Включить тёмную тему'; }
}
export function toggleTheme() { S.theme = isDark() ? 'light' : 'dark'; save(); applyTheme(); }
export function initTheme() { applyTheme(); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme); }
