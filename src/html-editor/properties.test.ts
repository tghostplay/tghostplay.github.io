import { describe, it, expect, beforeEach } from 'vitest';
import { mountProperties } from './properties';
import { EditorState } from './state';
import { emptyDoc } from './model';

describe('mountProperties (block)', () => {
  let container: HTMLElement;
  beforeEach(() => {
    document.body.innerHTML = '<div id="props"></div>';
    container = document.querySelector('#props')!;
  });

  it('shows a hint when nothing is selected', () => {
    mountProperties(container, new EditorState(emptyDoc()));
    expect(container.textContent).toContain('Nichts ausgewählt');
  });

  it('edits font size of the selected block', () => {
    const state = new EditorState(emptyDoc());
    const b = state.addBlock('paragraph');
    mountProperties(container, state);
    const input = container.querySelector<HTMLInputElement>('[data-prop="fontSize"]')!;
    input.value = '18';
    input.dispatchEvent(new Event('change'));
    const blk = state.doc.blocks[0]!;
    expect(blk.type).toBe('paragraph');
    if (blk.type === 'paragraph') expect(blk.style.fontSize).toBe(18);
    void b;
  });

  it('changes heading level', () => {
    const state = new EditorState(emptyDoc());
    state.addBlock('heading');
    mountProperties(container, state);
    const sel = container.querySelector<HTMLSelectElement>('[data-prop="level"]')!;
    sel.value = '3';
    sel.dispatchEvent(new Event('change'));
    const blk = state.doc.blocks[0]!;
    expect(blk.type).toBe('heading');
    if (blk.type === 'heading') expect(blk.level).toBe(3);
  });
});
