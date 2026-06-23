import type { EditorState } from './state';
import type { Align, Block, PageConfig } from './model';

function labeled(labelText: string, input: HTMLElement): HTMLElement {
  const wrap = document.createElement('label');
  wrap.className = 'he-field';
  const span = document.createElement('span');
  span.textContent = labelText;
  wrap.append(span, input);
  return wrap;
}

function numberInput(prop: string, value: number | undefined, onChange: (n: number) => void): HTMLInputElement {
  const input = document.createElement('input');
  input.type = 'number';
  input.dataset.prop = prop;
  if (value != null) input.value = String(value);
  input.addEventListener('change', () => {
    const n = Number(input.value);
    if (!Number.isNaN(n)) onChange(n);
  });
  return input;
}

function styleControls(container: HTMLElement, state: EditorState, block: Block & { style: import('./model').BlockStyle }): void {
  container.append(
    labeled('Schriftgröße (pt)', numberInput('fontSize', block.style.fontSize, (n) => state.updateStyle(block.id, { fontSize: n }))),
  );

  const color = document.createElement('input');
  color.type = 'color';
  color.dataset.prop = 'color';
  color.value = block.style.color ?? '#000000';
  color.addEventListener('change', () => state.updateStyle(block.id, { color: color.value }));
  container.append(labeled('Farbe', color));

  const align = document.createElement('select');
  align.dataset.prop = 'align';
  for (const a of ['left', 'center', 'right', 'justify'] as const) {
    const opt = document.createElement('option');
    opt.value = a;
    opt.textContent = a;
    if (block.style.align === a) opt.selected = true;
    align.appendChild(opt);
  }
  align.addEventListener('change', () => state.updateStyle(block.id, { align: align.value as Align }));
  container.append(labeled('Ausrichtung', align));

  container.append(
    labeled('Abstand oben (mm)', numberInput('marginTop', block.style.marginTop, (n) => state.updateStyle(block.id, { marginTop: n }))),
    labeled('Abstand unten (mm)', numberInput('marginBottom', block.style.marginBottom, (n) => state.updateStyle(block.id, { marginBottom: n }))),
    labeled('Innenabstand (mm)', numberInput('padding', block.style.padding, (n) => state.updateStyle(block.id, { padding: n }))),
  );

  const borderToggle = document.createElement('input');
  borderToggle.type = 'checkbox';
  borderToggle.dataset.prop = 'border';
  borderToggle.checked = block.style.border != null;
  borderToggle.addEventListener('change', () => {
    state.updateStyle(block.id, {
      border: borderToggle.checked ? { width: 1, style: 'solid', color: '#000000' } : undefined,
    });
  });
  container.append(labeled('Rahmen', borderToggle));
}

function alignSelect(
  prop: string,
  value: 'left' | 'center' | 'right',
  onChange: (a: 'left' | 'center' | 'right') => void,
): HTMLSelectElement {
  const sel = document.createElement('select');
  sel.dataset.prop = prop;
  for (const a of ['left', 'center', 'right'] as const) {
    const opt = document.createElement('option');
    opt.value = a;
    opt.textContent = a;
    if (value === a) opt.selected = true;
    sel.appendChild(opt);
  }
  sel.addEventListener('change', () => onChange(sel.value as 'left' | 'center' | 'right'));
  return sel;
}

function pageControls(container: HTMLElement, state: EditorState): void {
  const page = state.doc.page;

  const size = document.createElement('select');
  size.dataset.prop = 'size';
  for (const s of ['A4', 'Letter', 'A5'] as const) {
    const opt = document.createElement('option');
    opt.value = s;
    opt.textContent = s;
    if (page.size === s) opt.selected = true;
    size.appendChild(opt);
  }
  size.addEventListener('change', () => state.updatePage({ size: size.value as PageConfig['size'] }));
  container.append(labeled('Seitengröße', size));

  const sides = [
    ['top', 'Rand oben'],
    ['right', 'Rand rechts'],
    ['bottom', 'Rand unten'],
    ['left', 'Rand links'],
  ] as const;
  for (const [key, label] of sides) {
    container.append(
      labeled(`${label} (mm)`, numberInput(`margin-${key}`, page.margin[key], (n) =>
        state.updatePage({ margin: { ...state.doc.page.margin, [key]: n } }),
      )),
    );
  }

  const headerText = document.createElement('input');
  headerText.type = 'text';
  headerText.dataset.prop = 'headerText';
  headerText.value = page.header?.text ?? '';
  headerText.addEventListener('change', () =>
    state.updatePage({
      header: headerText.value
        ? { text: headerText.value, align: state.doc.page.header?.align ?? 'center' }
        : undefined,
    }),
  );
  container.append(labeled('Kopfzeile', headerText));

  container.append(
    labeled('Kopf-Ausrichtung', alignSelect('headerAlign', page.header?.align ?? 'center', (a) =>
      state.updatePage({ header: { text: state.doc.page.header?.text ?? '', align: a } }),
    )),
  );

  const footerText = document.createElement('input');
  footerText.type = 'text';
  footerText.dataset.prop = 'footerText';
  footerText.value = page.footer?.text ?? '';
  footerText.addEventListener('change', () =>
    state.updatePage({
      footer: {
        text: footerText.value,
        align: state.doc.page.footer?.align ?? 'center',
        showPageNumber: state.doc.page.footer?.showPageNumber ?? false,
      },
    }),
  );
  container.append(labeled('Fußzeile', footerText));

  container.append(
    labeled('Fuß-Ausrichtung', alignSelect('footerAlign', page.footer?.align ?? 'center', (a) =>
      state.updatePage({
        footer: {
          text: state.doc.page.footer?.text ?? '',
          align: a,
          showPageNumber: state.doc.page.footer?.showPageNumber ?? false,
        },
      }),
    )),
  );

  const pageNum = document.createElement('input');
  pageNum.type = 'checkbox';
  pageNum.dataset.prop = 'footerPageNumber';
  pageNum.checked = page.footer?.showPageNumber ?? false;
  pageNum.addEventListener('change', () =>
    state.updatePage({
      footer: {
        text: state.doc.page.footer?.text ?? '',
        align: state.doc.page.footer?.align ?? 'center',
        showPageNumber: pageNum.checked,
      },
    }),
  );
  container.append(labeled('Seitenzahl in Fußzeile', pageNum));
}

function blockSpecific(container: HTMLElement, state: EditorState, block: Block): void {
  switch (block.type) {
    case 'heading': {
      const sel = document.createElement('select');
      sel.dataset.prop = 'level';
      for (const lvl of [1, 2, 3, 4]) {
        const opt = document.createElement('option');
        opt.value = String(lvl);
        opt.textContent = `H${lvl}`;
        if (block.level === lvl) opt.selected = true;
        sel.appendChild(opt);
      }
      sel.addEventListener('change', () => state.updateBlock(block.id, { level: Number(sel.value) }));
      container.append(labeled('Ebene', sel));
      break;
    }
    case 'image': {
      const file = document.createElement('input');
      file.type = 'file';
      file.accept = 'image/*';
      file.dataset.prop = 'imageFile';
      file.addEventListener('change', () => {
        const f = file.files?.[0];
        if (!f) return;
        if (f.size > 2_000_000) {
          window.alert('Großes Bild (>2 MB) – Export und Speicher werden groß.');
        }
        const reader = new FileReader();
        reader.onload = () => state.updateBlock(block.id, { src: String(reader.result) });
        reader.readAsDataURL(f);
      });
      container.append(labeled('Bild hochladen', file));

      const alt = document.createElement('input');
      alt.type = 'text';
      alt.dataset.prop = 'alt';
      alt.value = block.alt;
      alt.addEventListener('change', () => state.updateBlock(block.id, { alt: alt.value }));
      container.append(labeled('Alt-Text', alt));

      container.append(
        labeled('Breite (%)', numberInput('widthPct', block.widthPct, (n) => state.updateBlock(block.id, { widthPct: n }))),
      );
      break;
    }
    case 'list': {
      const ordered = document.createElement('input');
      ordered.type = 'checkbox';
      ordered.dataset.prop = 'ordered';
      ordered.checked = block.ordered;
      ordered.addEventListener('change', () => state.updateBlock(block.id, { ordered: ordered.checked }));
      container.append(labeled('Nummeriert', ordered));

      const add = document.createElement('button');
      add.type = 'button';
      add.dataset.action = 'add-item';
      add.textContent = 'Eintrag hinzufügen';
      add.addEventListener('click', () => state.updateBlock(block.id, { items: [...block.items, ''] }));
      container.append(add);

      const remove = document.createElement('button');
      remove.type = 'button';
      remove.dataset.action = 'remove-item';
      remove.textContent = 'Letzten Eintrag entfernen';
      remove.addEventListener('click', () => state.updateBlock(block.id, { items: block.items.slice(0, -1) }));
      container.append(remove);
      break;
    }
    case 'table': {
      const header = document.createElement('input');
      header.type = 'checkbox';
      header.dataset.prop = 'headerRow';
      header.checked = block.headerRow;
      header.addEventListener('change', () => state.updateBlock(block.id, { headerRow: header.checked }));
      container.append(labeled('Kopfzeile', header));

      const addRow = document.createElement('button');
      addRow.type = 'button';
      addRow.dataset.action = 'add-row';
      addRow.textContent = 'Zeile hinzufügen';
      addRow.addEventListener('click', () => {
        const cols = block.rows[0]?.length ?? 1;
        state.updateBlock(block.id, { rows: [...block.rows, Array(cols).fill('')] });
      });
      const addCol = document.createElement('button');
      addCol.type = 'button';
      addCol.dataset.action = 'add-col';
      addCol.textContent = 'Spalte hinzufügen';
      addCol.addEventListener('click', () => {
        state.updateBlock(block.id, { rows: block.rows.map((r) => [...r, '']) });
      });
      container.append(addRow, addCol);
      break;
    }
    case 'spacer': {
      container.append(
        labeled('Höhe (mm)', numberInput('height', block.height, (n) => state.updateBlock(block.id, { height: n }))),
      );
      break;
    }
    default:
      break;
  }
}

export function mountProperties(container: HTMLElement, state: EditorState): void {
  const render = (): void => {
    container.textContent = '';
    const title = document.createElement('h2');
    title.className = 'he-panel__title';
    title.textContent = 'Eigenschaften';
    container.append(title);
    const sel = state.selection;
    if (sel.type === 'none') {
      const p = document.createElement('p');
      p.className = 'he-props-hint';
      p.textContent = 'Nichts ausgewählt.';
      container.append(p);
      return;
    }
    if (sel.type === 'block') {
      const block = state.doc.blocks.find((b) => b.id === sel.id);
      if (!block) return;
      if ('style' in block) styleControls(container, state, block);
      blockSpecific(container, state, block);
      return;
    }
    if (sel.type === 'page') {
      pageControls(container, state);
    }
  };
  state.subscribe(render);
  render();
}
