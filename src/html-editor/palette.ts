import type { EditorState } from './state';
import type { BlockType } from './model';

const PALETTE: Array<{ type: BlockType; label: string }> = [
  { type: 'heading', label: 'Überschrift' },
  { type: 'paragraph', label: 'Absatz' },
  { type: 'image', label: 'Bild' },
  { type: 'table', label: 'Tabelle' },
  { type: 'list', label: 'Liste' },
  { type: 'divider', label: 'Trennlinie' },
  { type: 'spacer', label: 'Abstand' },
  { type: 'pagebreak', label: 'Seitenumbruch' },
];

export function mountPalette(container: HTMLElement, state: EditorState): void {
  container.innerHTML = '<h2 class="he-panel__title">Bausteine</h2>';
  for (const { type, label } of PALETTE) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'he-palette__item';
    btn.dataset.type = type;
    btn.textContent = label;
    btn.addEventListener('click', () => state.addBlock(type));
    container.appendChild(btn);
  }
}
