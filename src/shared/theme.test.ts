import { describe, it, expect, beforeEach, vi } from 'vitest';
import { getTheme, setTheme, applyTheme, cycleTheme, initTheme } from './theme';

describe('theme', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  it('defaults to system', () => {
    expect(getTheme()).toBe('system');
  });

  it('persists and applies an explicit theme', () => {
    setTheme('dark');
    expect(getTheme()).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });

  it('resolves system to a concrete light/dark value', () => {
    applyTheme('system');
    expect(['light', 'dark']).toContain(document.documentElement.getAttribute('data-theme'));
  });

  it('cycles light -> dark -> system -> light', () => {
    setTheme('light');
    expect(cycleTheme()).toBe('dark');
    expect(cycleTheme()).toBe('system');
    expect(cycleTheme()).toBe('light');
  });

  it('initTheme applies the stored theme immediately', () => {
    localStorage.setItem('doceditor:theme', 'dark');
    initTheme();
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });

  it('initTheme re-applies on system change only when mode is system', () => {
    // Holder statt let-Variable: TS verfolgt Closure-Mutationen einer lokalen
    // let-Variable nicht und würde sie fälschlich auf null/never verengen.
    const captured: { handler: (() => void) | null } = { handler: null };
    let prefersDark = false;
    const mql = {
      get matches() {
        return prefersDark;
      },
      addEventListener: (_type: string, cb: () => void) => {
        captured.handler = cb;
      },
    } as unknown as MediaQueryList;
    const spy = vi.spyOn(window, 'matchMedia').mockReturnValue(mql);

    // mode 'light': a system change must NOT alter data-theme
    setTheme('light');
    initTheme();
    prefersDark = true;
    captured.handler?.();
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');

    // mode 'system': a system change DOES update data-theme
    setTheme('system');
    initTheme();
    prefersDark = true;
    captured.handler?.();
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

    spy.mockRestore();
  });
});
