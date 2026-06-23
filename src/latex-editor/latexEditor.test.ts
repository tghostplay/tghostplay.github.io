import { describe, it, expect, beforeEach } from 'vitest';
import { renderLatexEditor } from './latexEditor';
import type { ProjectRecord } from '../shared/types';

function ctx(data: unknown) {
  const root = document.querySelector<HTMLElement>('#app')!;
  const record: ProjectRecord = { id: 'p1', type: 'latex', schemaVersion: 1, data };
  return {
    root,
    id: 'p1',
    record,
    meta: { id: 'p1', type: 'latex' as const, name: 'Doc', createdAt: 0, updatedAt: 0 },
    autosaver: { schedule: () => {}, flush: async () => {} },
  };
}

describe('renderLatexEditor', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="app"></div>';
  });

  it('mounts palette, a CodeMirror editor and the toolbar', () => {
    renderLatexEditor(ctx({ docVersion: 1, source: '\\section{Hallo}' }));
    expect(document.querySelectorAll('.lx-palette .lx-palette__item').length).toBe(12);
    expect(document.querySelector('.lx-editor .cm-editor')).toBeTruthy();
    expect(document.querySelector('.lx-formula')).toBeTruthy();
    expect(document.querySelector('.lx-export')).toBeTruthy();
    expect(document.querySelector('.lx-import-input')).toBeTruthy();
  });

  it('does not throw and keeps the editor when a palette button is clicked', () => {
    renderLatexEditor(ctx(null));
    document.querySelector<HTMLButtonElement>('.lx-palette [data-id="equation"]')!.click();
    expect(document.querySelector('.lx-editor .cm-editor')).toBeTruthy();
  });
});
