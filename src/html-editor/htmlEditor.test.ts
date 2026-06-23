import { describe, it, expect, beforeEach } from 'vitest';
import { renderHtmlEditor } from './htmlEditor';
import type { ProjectRecord } from '../shared/types';

function ctx(data: unknown) {
  const root = document.querySelector<HTMLElement>('#app')!;
  const record: ProjectRecord = { id: 'p1', type: 'html', schemaVersion: 1, data };
  return {
    root,
    id: 'p1',
    record,
    meta: { id: 'p1', type: 'html' as const, name: 'Doc', createdAt: 0, updatedAt: 0 },
    autosaver: { schedule: () => {}, flush: async () => {} },
  };
}

describe('renderHtmlEditor', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="app"></div>';
  });

  it('mounts palette, canvas and properties', () => {
    renderHtmlEditor(ctx(null));
    expect(document.querySelector('.he-palette')).toBeTruthy();
    expect(document.querySelector('.he-canvas')).toBeTruthy();
    expect(document.querySelector('.he-properties')).toBeTruthy();
  });

  it('inserting from the palette shows a block in the canvas', () => {
    renderHtmlEditor(ctx(null));
    document.querySelector<HTMLButtonElement>('.he-palette [data-type="paragraph"]')!.click();
    expect(document.querySelectorAll('.he-canvas .he-block')).toHaveLength(1);
  });

  it('loads an existing valid document', () => {
    const doc = { docVersion: 1, page: { size: 'A4', margin: { top: 20, right: 20, bottom: 20, left: 20 } }, blocks: [
      { id: 'b1', type: 'paragraph', text: 'X', style: {} },
    ] };
    renderHtmlEditor(ctx(doc));
    expect(document.querySelectorAll('.he-canvas .he-block')).toHaveLength(1);
  });
});
