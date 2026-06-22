import type { EditorRenderer } from './editorPage';
import { escapeHtml } from './escape';

export const placeholderRenderer: EditorRenderer = ({ root, record, autosaver }) => {
  const value = typeof record.data === 'string' ? record.data : '';
  root.innerHTML = `
    <div class="editor-skeleton">
      <p class="editor-skeleton__hint">Platzhalter-Editor – speichert automatisch.</p>
      <textarea class="editor-skeleton__area">${escapeHtml(value)}</textarea>
    </div>`;
  const area = root.querySelector<HTMLTextAreaElement>('.editor-skeleton__area')!;
  area.addEventListener('input', () => autosaver.schedule(area.value));
};
