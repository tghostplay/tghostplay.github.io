import type { EditorRenderer } from '../shared/editorPage';
import { loadSource } from './model';
import { createEditor, type CodeEditor } from './editor';
import { mountPalette } from './palette';
import { LATEX_SNIPPETS } from './snippets';
import { openFormulaModal } from './formula/formulaModal';
import { stripDelimiters } from './formula/wrap';
import { downloadTex } from './export';

export const renderLatexEditor: EditorRenderer = ({ root, record, meta, autosaver }) => {
  const initial = loadSource(record.data);

  root.innerHTML = `
    <div class="lx">
      <aside class="lx-palette lx-panel"></aside>
      <div class="lx-main">
        <div class="lx-toolbar">
          <button type="button" class="lx-formula">Formel</button>
          <label class="lx-import-label">.tex importieren
            <input type="file" class="lx-import-input" accept=".tex,text/x-tex" hidden />
          </label>
          <button type="button" class="lx-export">Als .tex exportieren</button>
        </div>
        <div class="lx-editor"></div>
      </div>
    </div>`;

  const editor: CodeEditor = createEditor(
    root.querySelector<HTMLElement>('.lx-editor')!,
    initial,
    (src) => autosaver.schedule({ docVersion: 1, source: src }),
  );

  mountPalette(root.querySelector<HTMLElement>('.lx-palette')!, LATEX_SNIPPETS, (code) => {
    editor.insertAtCursor(code);
    editor.focus();
  });

  root.querySelector<HTMLButtonElement>('.lx-formula')!.addEventListener('click', () => {
    const selection = editor.getSelection();
    // Round-Trip geht von genau einer selektierten Formel aus.
    const { latex, mode } = stripDelimiters(selection);
    void import('./formula/mathfield')
      .then(({ createMathField }) => {
        openFormulaModal(root, {
          initialLatex: latex,
          mode: mode === 'raw' ? 'display' : mode,
          fieldFactory: createMathField,
          onConfirm: (wrapped) => {
            if (selection.length > 0) editor.replaceSelection(wrapped);
            else editor.insertAtCursor(wrapped);
            editor.focus();
          },
        });
      })
      .catch((err) => {
        console.error('[latex-editor] MathLive konnte nicht geladen werden:', err);
      });
  });

  root.querySelector<HTMLButtonElement>('.lx-export')!.addEventListener('click', () => {
    const filename = `${(meta?.name ?? 'dokument').replace(/[^\w.-]+/g, '_')}.tex`;
    downloadTex(editor.getSource(), filename);
  });

  const importInput = root.querySelector<HTMLInputElement>('.lx-import-input')!;
  importInput.addEventListener('change', async () => {
    const file = importInput.files?.[0];
    if (!file) return;
    try {
      editor.setSource(await file.text());
    } catch {
      window.alert('Datei konnte nicht gelesen werden.');
    }
  });
};
