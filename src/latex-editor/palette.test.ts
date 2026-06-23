import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mountPalette } from './palette';
import { LATEX_SNIPPETS } from './snippets';

describe('mountPalette', () => {
  let container: HTMLElement;
  beforeEach(() => {
    document.body.innerHTML = '<div id="p"></div>';
    container = document.querySelector('#p')!;
  });

  it('renders one button per snippet', () => {
    mountPalette(container, LATEX_SNIPPETS, () => {});
    expect(container.querySelectorAll('.lx-palette__item')).toHaveLength(LATEX_SNIPPETS.length);
  });

  it('calls onInsert with the clicked snippet code', () => {
    const onInsert = vi.fn();
    mountPalette(container, LATEX_SNIPPETS, onInsert);
    container.querySelector<HTMLButtonElement>('[data-id="equation"]')!.click();
    const eq = LATEX_SNIPPETS.find((s) => s.id === 'equation')!;
    expect(onInsert).toHaveBeenCalledWith(eq.code);
  });
});
