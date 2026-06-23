import { describe, it, expect, beforeEach, vi } from 'vitest';
import { openFormulaModal } from './formulaModal';

function stubField(): HTMLElement & { value: string } {
  const el = document.createElement('div') as HTMLDivElement & { value: string };
  el.value = '';
  return el;
}

describe('openFormulaModal', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('confirms with inline-wrapped LaTeX from the field', () => {
    const onConfirm = vi.fn();
    const field = stubField();
    openFormulaModal(document.body, {
      onConfirm,
      fieldFactory: (init) => {
        field.value = init;
        return field;
      },
    });
    field.value = '\\frac{a}{b}';
    document.querySelector<HTMLSelectElement>('[data-prop="mode"]')!.value = 'inline';
    document.querySelector<HTMLButtonElement>('[data-action="confirm"]')!.click();
    expect(onConfirm).toHaveBeenCalledWith('$\\frac{a}{b}$');
    expect(document.querySelector('.lx-modal')).toBeNull();
  });

  it('initializes the field for round-trip editing and defaults to display', () => {
    const onConfirm = vi.fn();
    let initWith = '';
    const field = stubField();
    openFormulaModal(document.body, {
      initialLatex: 'x^2',
      onConfirm,
      fieldFactory: (init) => {
        initWith = init;
        field.value = init;
        return field;
      },
    });
    expect(initWith).toBe('x^2');
    document.querySelector<HTMLButtonElement>('[data-action="confirm"]')!.click();
    expect(onConfirm).toHaveBeenCalledWith('\\[x^2\\]');
  });

  it('cancel closes without confirming', () => {
    const onConfirm = vi.fn();
    openFormulaModal(document.body, {
      onConfirm,
      fieldFactory: (init) => {
        const f = stubField();
        f.value = init;
        return f;
      },
    });
    document.querySelector<HTMLButtonElement>('[data-action="cancel"]')!.click();
    expect(onConfirm).not.toHaveBeenCalled();
    expect(document.querySelector('.lx-modal')).toBeNull();
  });
});
