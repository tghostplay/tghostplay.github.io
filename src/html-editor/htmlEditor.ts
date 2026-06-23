import type { EditorRenderer } from '../shared/editorPage';
import { emptyDoc, isHtmlDoc } from './model';
import { EditorState } from './state';
import { mountPalette } from './palette';
import { mountCanvas } from './canvas';
import { mountProperties } from './properties';
import { downloadHtml } from './export/htmlExport';

export const renderHtmlEditor: EditorRenderer = ({ root, record, meta, autosaver }) => {
  const doc = isHtmlDoc(record.data) ? record.data : emptyDoc();
  const state = new EditorState(doc, { autosave: (d) => autosaver.schedule(d) });

  root.innerHTML = `
    <div class="he">
      <aside class="he-palette he-panel"></aside>
      <div class="he-main">
        <div class="he-toolbar">
          <button type="button" class="he-export">Als HTML exportieren</button>
        </div>
        <div class="he-canvas"></div>
      </div>
      <aside class="he-properties he-panel"></aside>
    </div>`;

  mountPalette(root.querySelector<HTMLElement>('.he-palette')!, state);
  mountCanvas(root.querySelector<HTMLElement>('.he-canvas')!, state);
  mountProperties(root.querySelector<HTMLElement>('.he-properties')!, state);

  const filename = `${(meta?.name ?? 'dokument').replace(/[^\w.-]+/g, '_')}.html`;
  root.querySelector<HTMLButtonElement>('.he-export')!.addEventListener('click', () => {
    downloadHtml(state.doc, filename);
  });
};
