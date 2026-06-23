import type { Block } from './model';
import { styleDecls } from './model';
import type { EditorState } from './state';

export function renderBlockEditor(block: Block, state: EditorState): HTMLElement {
  switch (block.type) {
    case 'heading': {
      const el = document.createElement(`h${block.level}`);
      el.contentEditable = 'true';
      el.textContent = block.text;
      el.setAttribute('style', styleDecls(block.style));
      el.addEventListener('input', () => state.setText(block.id, el.textContent ?? ''));
      return el;
    }
    case 'paragraph': {
      const el = document.createElement('p');
      el.contentEditable = 'true';
      el.textContent = block.text;
      el.setAttribute('style', styleDecls(block.style));
      el.addEventListener('input', () => state.setText(block.id, el.textContent ?? ''));
      return el;
    }
    case 'image': {
      if (block.src) {
        const img = document.createElement('img');
        img.src = block.src;
        img.alt = block.alt;
        if (block.widthPct != null) img.style.width = `${block.widthPct}%`;
        return img;
      }
      const ph = document.createElement('div');
      ph.className = 'block-image-empty';
      ph.textContent = 'Kein Bild – im Eigenschaften-Panel hochladen.';
      return ph;
    }
    case 'list': {
      const el = document.createElement(block.ordered ? 'ol' : 'ul');
      el.setAttribute('style', styleDecls(block.style));
      block.items.forEach((item, i) => {
        const li = document.createElement('li');
        li.contentEditable = 'true';
        li.textContent = item;
        li.addEventListener('input', () => state.setItem(block.id, i, li.textContent ?? ''));
        el.appendChild(li);
      });
      return el;
    }
    case 'table': {
      const table = document.createElement('table');
      table.setAttribute('style', `border-collapse:collapse;${styleDecls(block.style)}`);
      block.rows.forEach((row, r) => {
        const tr = document.createElement('tr');
        row.forEach((cellText, c) => {
          const cell = document.createElement(block.headerRow && r === 0 ? 'th' : 'td');
          cell.contentEditable = 'true';
          cell.textContent = cellText;
          if (block.style.border) {
            cell.style.border = `${block.style.border.width}px ${block.style.border.style} ${block.style.border.color}`;
          }
          cell.style.padding = '1mm';
          cell.addEventListener('input', () => state.setCell(block.id, r, c, cell.textContent ?? ''));
          tr.appendChild(cell);
        });
        table.appendChild(tr);
      });
      return table;
    }
    case 'divider': {
      const el = document.createElement('hr');
      el.setAttribute('style', styleDecls(block.style));
      return el;
    }
    case 'spacer': {
      const el = document.createElement('div');
      el.className = 'block-spacer';
      el.style.height = `${block.height}mm`;
      return el;
    }
    case 'pagebreak': {
      const el = document.createElement('div');
      el.className = 'block-pagebreak';
      el.textContent = '— Seitenumbruch —';
      return el;
    }
  }
}
