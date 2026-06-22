import { describe, it, expect, beforeEach } from 'vitest';
import { getTheme, setTheme, applyTheme, cycleTheme } from './theme';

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
});
