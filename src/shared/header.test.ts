import { describe, it, expect, beforeEach } from 'vitest';
import './header';
import { getTheme } from './theme';

describe('app-header', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  it('renders the editor type label', () => {
    document.body.innerHTML = '<app-header current="html"></app-header>';
    expect(document.body.textContent).toContain('HTML/PDF-Editor');
  });

  it('renders an optional project name', () => {
    document.body.innerHTML = '<app-header current="latex" project-name="Meine Arbeit"></app-header>';
    expect(document.body.textContent).toContain('Meine Arbeit');
  });

  it('cycles the theme when the toggle is clicked', () => {
    localStorage.setItem('doceditor:theme', 'light');
    document.body.innerHTML = '<app-header current="dashboard"></app-header>';
    const btn = document.querySelector<HTMLButtonElement>('.app-header__theme')!;
    expect(btn.textContent).toContain('Hell');
    btn.click();
    expect(getTheme()).toBe('dark');
    expect(btn.textContent).toContain('Dunkel');
  });

  it('degrades gracefully for an unknown current value', () => {
    document.body.innerHTML = '<app-header current="unknown"></app-header>';
    const span = document.querySelector('.app-header__type')!;
    expect(span.textContent).toBe('');
  });
});
