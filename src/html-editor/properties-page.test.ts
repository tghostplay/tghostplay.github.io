import { describe, it, expect, beforeEach } from 'vitest';
import { mountProperties } from './properties';
import { EditorState } from './state';
import { emptyDoc } from './model';

describe('mountProperties (page)', () => {
  let container: HTMLElement;
  beforeEach(() => {
    document.body.innerHTML = '<div id="props"></div>';
    container = document.querySelector('#props')!;
  });

  it('shows page size when the page is selected', () => {
    const state = new EditorState(emptyDoc());
    state.selectPage();
    mountProperties(container, state);
    expect(container.querySelector('[data-prop="size"]')).toBeTruthy();
  });

  it('updates page size', () => {
    const state = new EditorState(emptyDoc());
    state.selectPage();
    mountProperties(container, state);
    const sel = container.querySelector<HTMLSelectElement>('[data-prop="size"]')!;
    sel.value = 'Letter';
    sel.dispatchEvent(new Event('change'));
    expect(state.doc.page.size).toBe('Letter');
  });

  it('enables the page-number footer', () => {
    const state = new EditorState(emptyDoc());
    state.selectPage();
    mountProperties(container, state);
    const cb = container.querySelector<HTMLInputElement>('[data-prop="footerPageNumber"]')!;
    cb.checked = true;
    cb.dispatchEvent(new Event('change'));
    expect(state.doc.page.footer?.showPageNumber).toBe(true);
  });

  it('keeps the page number when the footer text is edited afterwards', () => {
    const state = new EditorState(emptyDoc());
    state.selectPage();
    mountProperties(container, state);
    const cb = container.querySelector<HTMLInputElement>('[data-prop="footerPageNumber"]')!;
    cb.checked = true;
    cb.dispatchEvent(new Event('change'));
    const ft = container.querySelector<HTMLInputElement>('[data-prop="footerText"]')!;
    ft.value = 'Fuß';
    ft.dispatchEvent(new Event('change'));
    expect(state.doc.page.footer?.text).toBe('Fuß');
    expect(state.doc.page.footer?.showPageNumber).toBe(true);
  });
});
