import { describe, it, expect, beforeEach } from 'vitest';
import { mountCanvas } from './canvas';
import { EditorState } from './state';
import { emptyDoc } from './model';

describe('mountCanvas', () => {
  let container: HTMLElement;
  beforeEach(() => {
    document.body.innerHTML = '<div id="c"></div>';
    container = document.querySelector('#c')!;
  });

  it('renders one .he-block per block and re-renders on add', () => {
    const state = new EditorState(emptyDoc());
    mountCanvas(container, state);
    expect(container.querySelectorAll('.he-block')).toHaveLength(0);
    state.addBlock('paragraph');
    expect(container.querySelectorAll('.he-block')).toHaveLength(1);
  });

  it('selects a block when its wrapper is clicked', () => {
    const state = new EditorState(emptyDoc());
    const b = state.addBlock('paragraph');
    mountCanvas(container, state);
    container.querySelector<HTMLElement>('.he-block')!.click();
    expect(state.selection).toEqual({ type: 'block', id: b.id });
  });

  it('deletes a block via its delete button', () => {
    const state = new EditorState(emptyDoc());
    state.addBlock('paragraph');
    mountCanvas(container, state);
    container.querySelector<HTMLButtonElement>('.he-block__tools button[data-action="delete"]')!.click();
    expect(state.doc.blocks).toHaveLength(0);
  });
});
