export type ThemeMode = 'light' | 'dark' | 'system';

const THEME_KEY = 'doceditor:theme';

export function getTheme(): ThemeMode {
  const v = localStorage.getItem(THEME_KEY);
  return v === 'light' || v === 'dark' || v === 'system' ? v : 'system';
}

function resolveMode(mode: ThemeMode): 'light' | 'dark' {
  if (mode === 'system') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return mode;
}

export function applyTheme(mode: ThemeMode = getTheme()): void {
  document.documentElement.setAttribute('data-theme', resolveMode(mode));
}

export function setTheme(mode: ThemeMode): void {
  localStorage.setItem(THEME_KEY, mode);
  applyTheme(mode);
}

export function cycleTheme(): ThemeMode {
  const order: ThemeMode[] = ['light', 'dark', 'system'];
  const next = order[(order.indexOf(getTheme()) + 1) % order.length]!;
  setTheme(next);
  return next;
}

export function initTheme(): void {
  const mql = window.matchMedia('(prefers-color-scheme: dark)');
  applyTheme();
  mql.addEventListener('change', () => {
    if (getTheme() === 'system') applyTheme('system');
  });
}
