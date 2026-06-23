import { describe, it, expect, beforeEach } from 'vitest';
import { createEditor } from './editor';

describe('createEditor', () => {
  let host: HTMLElement;
  beforeEach(() => {
    document.body.innerHTML = '<div id="host"></div>';
    host = document.querySelector('#host')!;
  });

  it('exposes the initial source', () => {
    const ed = createEditor(host, '\\documentclass{article}', () => {});
    expect(ed.getSource()).toBe('\\documentclass{article}');
    ed.destroy();
  });

  it('inserts text at the cursor and notifies onChange', () => {
    let changed = '';
    const ed = createEditor(host, 'ab', (s) => {
      changed = s;
    });
    ed.insertAtCursor('X');
    expect(ed.getSource()).toContain('X');
    expect(changed).toBe(ed.getSource());
    ed.destroy();
  });

  it('replaces the whole source via setSource', () => {
    const ed = createEditor(host, 'old', () => {});
    ed.setSource('new');
    expect(ed.getSource()).toBe('new');
    ed.destroy();
  });
});
