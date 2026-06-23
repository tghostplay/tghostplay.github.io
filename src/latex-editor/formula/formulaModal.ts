import { wrapFormula, type FormulaMode } from './wrap';

export interface FormulaModalOptions {
  initialLatex?: string;
  mode?: FormulaMode;
  onConfirm: (wrapped: string) => void;
  onCancel?: () => void;
  fieldFactory: (initial: string) => HTMLElement & { value: string };
}

export function openFormulaModal(host: HTMLElement, opts: FormulaModalOptions): void {
  const field = opts.fieldFactory(opts.initialLatex ?? '');
  field.classList.add('lx-modal__field');

  const overlay = document.createElement('div');
  overlay.className = 'lx-modal';
  const panel = document.createElement('div');
  panel.className = 'lx-modal__panel';

  const title = document.createElement('h2');
  title.textContent = 'Formel';

  const fieldHost = document.createElement('div');
  fieldHost.className = 'lx-modal__field-host';
  fieldHost.append(field);

  const modeLabel = document.createElement('label');
  modeLabel.className = 'lx-modal__mode';
  modeLabel.textContent = 'Darstellung ';
  const modeSelect = document.createElement('select');
  modeSelect.dataset.prop = 'mode';
  const options: Array<[FormulaMode, string]> = [
    ['display', 'Abgesetzt \\[ \\]'],
    ['inline', 'Inline $ $'],
  ];
  for (const [value, label] of options) {
    const opt = document.createElement('option');
    opt.value = value;
    opt.textContent = label;
    if ((opts.mode ?? 'display') === value) opt.selected = true;
    modeSelect.append(opt);
  }
  modeLabel.append(modeSelect);

  const actions = document.createElement('div');
  actions.className = 'lx-modal__actions';
  const confirm = document.createElement('button');
  confirm.type = 'button';
  confirm.dataset.action = 'confirm';
  confirm.textContent = 'Einfügen';
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.dataset.action = 'cancel';
  cancel.textContent = 'Abbrechen';
  actions.append(confirm, cancel);

  const close = (): void => overlay.remove();

  confirm.addEventListener('click', () => {
    opts.onConfirm(wrapFormula(field.value, modeSelect.value as FormulaMode));
    close();
  });
  cancel.addEventListener('click', () => {
    close();
    opts.onCancel?.();
  });

  panel.append(title, fieldHost, modeLabel, actions);
  overlay.append(panel);
  host.append(overlay);
  if (typeof (field as { focus?: () => void }).focus === 'function') field.focus();
}
