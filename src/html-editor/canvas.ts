import type { EditorState } from './state';
import { renderBlockEditor } from './blocks';

export function mountCanvas(container: HTMLElement, state: EditorState): void {
  const render = (): void => {
    container.innerHTML = '';
    const page = document.createElement('div');
    page.className = 'he-page';
    page.dataset.size = state.doc.page.size;
    page.addEventListener('click', (e) => {
      if (e.target === page) state.selectPage();
    });

    state.doc.blocks.forEach((block, index) => {
      const wrap = document.createElement('div');
      wrap.className = 'he-block';
      wrap.dataset.id = block.id;
      wrap.dataset.index = String(index);
      wrap.draggable = true;
      if (state.selection.type === 'block' && state.selection.id === block.id) {
        wrap.classList.add('he-block--selected');
      }
      wrap.addEventListener('click', (e) => {
        e.stopPropagation();
        state.select(block.id);
      });
      wrap.addEventListener('dragstart', (e) => {
        e.dataTransfer?.setData('text/plain', String(index));
      });
      wrap.addEventListener('dragover', (e) => e.preventDefault());
      wrap.addEventListener('drop', (e) => {
        e.preventDefault();
        const from = Number(e.dataTransfer?.getData('text/plain'));
        if (!Number.isNaN(from) && from !== index) state.moveBlock(from, index);
      });

      const tools = document.createElement('div');
      tools.className = 'he-block__tools';
      const dup = document.createElement('button');
      dup.type = 'button';
      dup.dataset.action = 'duplicate';
      dup.textContent = 'Duplizieren';
      dup.addEventListener('click', (e) => {
        e.stopPropagation();
        state.duplicateBlock(block.id);
      });
      const del = document.createElement('button');
      del.type = 'button';
      del.dataset.action = 'delete';
      del.textContent = 'Löschen';
      del.addEventListener('click', (e) => {
        e.stopPropagation();
        state.deleteBlock(block.id);
      });
      tools.append(dup, del);

      wrap.append(tools, renderBlockEditor(block, state));
      page.appendChild(wrap);
    });

    container.appendChild(page);
  };

  state.subscribe(render);
  render();
}
