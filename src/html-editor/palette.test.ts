import { describe, it, expect, beforeEach } from 'vitest';
import { mountPalette } from './palette';
import { EditorState } from './state';
import { emptyDoc } from './model';

describe('mountPalette', () => {
  let container: HTMLElement;
  beforeEach(() => {
    document.body.innerHTML = '<div id="p"></div>';
    container = document.querySelector('#p')!;
  });

  it('renders one button per block type', () => {
    mountPalette(container, new EditorState(emptyDoc()));
    expect(container.querySelectorAll('.he-palette__item')).toHaveLength(8);
  });

  it('adds a block of the clicked type', () => {
    const state = new EditorState(emptyDoc());
    mountPalette(container, state);
    container.querySelector<HTMLButtonElement>('[data-type="table"]')!.click();
    expect(state.doc.blocks[0]!.type).toBe('table');
  });
});
