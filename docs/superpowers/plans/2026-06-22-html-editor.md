# HTML/PDF-Editor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Baut den blockbasierten HTML/PDF-Editor (`/html-editor/`): eine eigene Vanilla-Block-Engine mit voller Baustein-Palette, Block-Ebenen-Styling und WeasyPrint-tauglichem statischem HTML-Export, integriert in die Fundament-Shell.

**Architecture:** Ein typisiertes `HtmlDoc` (Seiten-Konfig + geordnete Bausteine) ist der opake `data`-Payload des Projekts. Ein `EditorState`-Controller hält Dokument + Auswahl und verdrahtet Autosave. Reine Render-Schichten (`palette`/`canvas`/`properties`) abonnieren den State; ein reiner Serializer (`htmlExport`) erzeugt aus `HtmlDoc` eine eigenständige HTML-Datei. Der geteilte `bootEditorPage` wird zu einem dünnen Lader mit Render-Callback generalisiert.

**Tech Stack:** Vanilla TypeScript + DOM/Web Components (kein Framework), Vitest + happy-dom. Wiederverwendung aus dem Fundament: Storage-Fassade, `createAutosaver`, `<app-header>`, `initTheme`, `src/shared/escape.ts`.

## Global Constraints

- **Rein statisch:** kein Backend; Export-HTML enthält **kein `<script>`** und **kein CSS-Grid**; CSS inline, Bilder als `data:`-base64.
- **Vanilla TS**, keine neuen Frameworks/Abhängigkeiten.
- **Sprache:** UI-Texte Deutsch, Code-Bezeichner Englisch.
- **Persistenz nur über die Storage-Fassade** (`getProject`/`saveProject`); kein direkter localStorage/IndexedDB-Zugriff aus dem Editor.
- **Escaping nur über `src/shared/escape.ts`:** `escapeHtml` für Element-Inhalt, `escapeAttr` für doppelt-quotierte Attribute. Keine eigenen Escape-Kopien.
- **Einheiten:** Schriftgröße in **pt**, Abstände/Ränder in **mm**.
- **Block-IDs** via `crypto.randomUUID()`.
- **Datenmodell** ist der opake `ProjectRecord.data`; `HtmlDoc.docVersion === 1`.
- **Editor-UI** darf CSS-Grid/Flex frei nutzen (nur der **Export** ist Grid-frei).
- TDD; Vitest + happy-dom. `npm run typecheck` **und** `npm test` müssen grün sein (CI gated beides vor dem Build). Fokus-Test: `npx vitest run <pfad>`.

---

### Task 1: `bootEditorPage` zu Lader-mit-Render-Callback refactoren

**Files:**
- Modify: `src/shared/editorPage.ts`
- Create: `src/shared/placeholderEditor.ts`
- Modify: `src/shared/editorPage.test.ts`
- Modify: `src/latex-editor/main.ts`, `src/html-editor/main.ts`

**Interfaces:**
- Consumes: `getProject`, `listProjects` (storage); `createAutosaver`, `Autosaver` (autosave); `initTheme` (theme); `escapeAttr` (escape); `<app-header>`.
- Produces:
  - `interface EditorContext { root: HTMLElement; id: string; record: ProjectRecord; meta: ProjectMeta | undefined; autosaver: Autosaver }`
  - `type EditorRenderer = (ctx: EditorContext) => void`
  - `bootEditorPage(type: EditorType, renderContent: EditorRenderer, root?: HTMLElement): Promise<void>` — lädt Projekt, rendert Fallbacks ODER Header + `<main class="editor-mount">` und ruft `renderContent` mit der Mount-`root` + einem vom Lader erzeugten `autosaver`.
  - `placeholderRenderer: EditorRenderer` (textarea-Platzhalter, von LaTeX genutzt).

- [ ] **Step 1: Tests auf die neue API umschreiben** (`src/shared/editorPage.test.ts` — Datei ersetzen)

```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { bootEditorPage } from './editorPage';
import { placeholderRenderer } from './placeholderEditor';
import { createProject, saveProject, getProject } from './storage';

describe('editor page boot', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="app"></div>';
  });

  it('renders editor content via the provided renderer', async () => {
    const rec = await createProject('html', 'Doc');
    await saveProject(rec.id, 'hallo welt');
    window.history.replaceState({}, '', `/html-editor/?project=${rec.id}`);
    await bootEditorPage('html', placeholderRenderer);
    const area = document.querySelector<HTMLTextAreaElement>('.editor-skeleton__area')!;
    expect(area).toBeTruthy();
    expect(area.value).toBe('hallo welt');
  });

  it('mounts the renderer inside an .editor-mount under the header', async () => {
    const rec = await createProject('html', 'Doc');
    window.history.replaceState({}, '', `/html-editor/?project=${rec.id}`);
    let receivedRoot: HTMLElement | null = null;
    await bootEditorPage('html', (ctx) => {
      receivedRoot = ctx.root;
    });
    expect(receivedRoot).toBeTruthy();
    expect(receivedRoot!.classList.contains('editor-mount')).toBe(true);
  });

  it('does NOT call the renderer when the project is missing', async () => {
    window.history.replaceState({}, '', '/html-editor/?project=nope');
    let called = false;
    await bootEditorPage('html', () => {
      called = true;
    });
    expect(called).toBe(false);
    expect(document.body.textContent).toContain('Projekt nicht gefunden');
  });

  it('does NOT call the renderer when no project param is given', async () => {
    window.history.replaceState({}, '', '/html-editor/');
    let called = false;
    await bootEditorPage('html', () => {
      called = true;
    });
    expect(called).toBe(false);
    expect(document.body.textContent).toContain('Kein Projekt angegeben');
  });

  it('autosaves edits through the placeholder renderer', async () => {
    const rec = await createProject('latex', 'Doc');
    window.history.replaceState({}, '', `/latex-editor/?project=${rec.id}`);
    await bootEditorPage('latex', placeholderRenderer);
    const area = document.querySelector<HTMLTextAreaElement>('.editor-skeleton__area')!;
    area.value = 'neuer text';
    area.dispatchEvent(new Event('input'));
    await new Promise((r) => setTimeout(r, 900));
    expect((await getProject(rec.id))!.data).toBe('neuer text');
  });
});
```

- [ ] **Step 2: Test ausführen (muss fehlschlagen)**

Run: `npx vitest run src/shared/editorPage.test.ts`
Expected: FAIL (`placeholderRenderer` nicht exportiert / Signatur passt nicht).

- [ ] **Step 3: `editorPage.ts` refactoren** (Datei ersetzen)

```ts
import type { EditorType, ProjectMeta, ProjectRecord } from './types';
import { getProject, listProjects } from './storage';
import { createAutosaver, type Autosaver } from './autosave';
import { initTheme } from './theme';
import './header';
import { escapeAttr } from './escape';

export interface EditorContext {
  root: HTMLElement;
  id: string;
  record: ProjectRecord;
  meta: ProjectMeta | undefined;
  autosaver: Autosaver;
}

export type EditorRenderer = (ctx: EditorContext) => void;

function renderMessage(root: HTMLElement, type: EditorType, message: string): void {
  root.innerHTML = `
    <app-header current="${type}"></app-header>
    <main class="editor-empty">
      <p>${message}</p>
      <a href="/">Zurück zum Dashboard</a>
    </main>`;
}

export async function bootEditorPage(
  type: EditorType,
  renderContent: EditorRenderer,
  root: HTMLElement = document.querySelector<HTMLElement>('#app')!,
): Promise<void> {
  initTheme();
  const id = new URLSearchParams(window.location.search).get('project');
  if (!id) {
    renderMessage(root, type, 'Kein Projekt angegeben.');
    return;
  }
  const record = await getProject(id);
  if (!record || record.type !== type) {
    renderMessage(root, type, 'Projekt nicht gefunden.');
    return;
  }
  const meta = listProjects().find((m) => m.id === id);
  root.innerHTML = `
    <app-header current="${type}" project-name="${escapeAttr(meta?.name ?? '')}"></app-header>
    <main class="editor-mount"></main>`;
  const mount = root.querySelector<HTMLElement>('.editor-mount')!;
  const autosaver = createAutosaver(id);
  window.addEventListener('beforeunload', () => {
    void autosaver.flush();
  });
  renderContent({ root: mount, id, record, meta, autosaver });
}
```

- [ ] **Step 4: `placeholderEditor.ts` anlegen** (extrahierter Textarea-Platzhalter)

```ts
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
```

- [ ] **Step 5: Editor-Entries an die neue Signatur anpassen**

`src/latex-editor/main.ts`:
```ts
import '../shared/styles/tokens.css';
import '../shared/styles/base.css';
import { bootEditorPage } from '../shared/editorPage';
import { placeholderRenderer } from '../shared/placeholderEditor';

void bootEditorPage('latex', placeholderRenderer);
```

`src/html-editor/main.ts` (vorerst ebenfalls Platzhalter — wird in Task 11 umgestellt):
```ts
import '../shared/styles/tokens.css';
import '../shared/styles/base.css';
import { bootEditorPage } from '../shared/editorPage';
import { placeholderRenderer } from '../shared/placeholderEditor';

void bootEditorPage('html', placeholderRenderer);
```

- [ ] **Step 6: Tests + Typecheck + Build ausführen**

Run: `npx vitest run src/shared/editorPage.test.ts`
Expected: PASS (5 Tests).
Run: `npm run typecheck && npm run build`
Expected: typecheck sauber; Build erzeugt die drei HTML-Outputs.

- [ ] **Step 7: Commit**

```bash
git add src/shared/editorPage.ts src/shared/placeholderEditor.ts src/shared/editorPage.test.ts src/latex-editor/main.ts src/html-editor/main.ts
git commit -m "refactor: bootEditorPage als Lader mit Render-Callback"
```

---

### Task 2: Datenmodell (`model.ts`)

**Files:**
- Create: `src/html-editor/model.ts`
- Test: `src/html-editor/model.test.ts`

**Interfaces:**
- Consumes: nichts.
- Produces: `Align`, `BlockStyle`, `PageConfig`, `Block` (Union), `BlockType`, `HtmlDoc`; `createBlock(type: BlockType): Block`; `emptyDoc(): HtmlDoc`; `isHtmlDoc(v: unknown): v is HtmlDoc`; `styleDecls(style: BlockStyle | undefined): string`.

- [ ] **Step 1: Failing test** (`src/html-editor/model.test.ts`)

```ts
import { describe, it, expect } from 'vitest';
import { createBlock, emptyDoc, isHtmlDoc, styleDecls } from './model';

describe('model', () => {
  it('creates a heading block with defaults', () => {
    const b = createBlock('heading');
    expect(b.type).toBe('heading');
    if (b.type === 'heading') expect(b.level).toBe(2);
    expect(b.id).toBeTruthy();
  });

  it('creates a table block with a 2x2 grid', () => {
    const b = createBlock('table');
    if (b.type === 'table') {
      expect(b.rows).toHaveLength(2);
      expect(b.rows[0]).toHaveLength(2);
      expect(b.headerRow).toBe(true);
    }
  });

  it('emptyDoc is A4 with no blocks', () => {
    const d = emptyDoc();
    expect(d.docVersion).toBe(1);
    expect(d.page.size).toBe('A4');
    expect(d.blocks).toEqual([]);
  });

  it('isHtmlDoc accepts a valid doc and rejects junk', () => {
    expect(isHtmlDoc(emptyDoc())).toBe(true);
    expect(isHtmlDoc({ docVersion: 2 })).toBe(false);
    expect(isHtmlDoc('x')).toBe(false);
    expect(isHtmlDoc(null)).toBe(false);
  });

  it('styleDecls emits pt for font and mm for spacing', () => {
    const css = styleDecls({ fontSize: 12, marginTop: 5, align: 'center' });
    expect(css).toContain('font-size:12pt');
    expect(css).toContain('margin-top:5mm');
    expect(css).toContain('text-align:center');
  });
});
```

- [ ] **Step 2: Test ausführen (muss fehlschlagen)**

Run: `npx vitest run src/html-editor/model.test.ts`
Expected: FAIL (`Failed to resolve import './model'`).

- [ ] **Step 3: `model.ts` implementieren**

```ts
export type Align = 'left' | 'center' | 'right' | 'justify';

export interface BlockStyle {
  fontSize?: number; // pt
  color?: string; // hex
  align?: Align;
  marginTop?: number; // mm
  marginBottom?: number; // mm
  padding?: number; // mm
  border?: { width: number; style: 'solid' | 'dashed'; color: string };
}

export interface PageConfig {
  size: 'A4' | 'Letter' | 'A5';
  margin: { top: number; right: number; bottom: number; left: number }; // mm
  header?: { text: string; align: 'left' | 'center' | 'right' };
  footer?: { text: string; align: 'left' | 'center' | 'right'; showPageNumber: boolean };
}

export type Block =
  | { id: string; type: 'heading'; level: 1 | 2 | 3 | 4; text: string; style: BlockStyle }
  | { id: string; type: 'paragraph'; text: string; style: BlockStyle }
  | { id: string; type: 'image'; src: string; alt: string; widthPct?: number; style: BlockStyle }
  | { id: string; type: 'table'; rows: string[][]; headerRow: boolean; style: BlockStyle }
  | { id: string; type: 'list'; ordered: boolean; items: string[]; style: BlockStyle }
  | { id: string; type: 'divider'; style: BlockStyle }
  | { id: string; type: 'spacer'; height: number }
  | { id: string; type: 'pagebreak' };

export type BlockType = Block['type'];

export interface HtmlDoc {
  docVersion: 1;
  page: PageConfig;
  blocks: Block[];
}

export function createBlock(type: BlockType): Block {
  const id = crypto.randomUUID();
  const style: BlockStyle = {};
  switch (type) {
    case 'heading':
      return { id, type, level: 2, text: 'Überschrift', style };
    case 'paragraph':
      return { id, type, text: 'Neuer Absatz.', style };
    case 'image':
      return { id, type, src: '', alt: '', style };
    case 'table':
      return { id, type, rows: [['', ''], ['', '']], headerRow: true, style };
    case 'list':
      return { id, type, ordered: false, items: ['Eintrag'], style };
    case 'divider':
      return { id, type, style };
    case 'spacer':
      return { id, type, height: 10 };
    case 'pagebreak':
      return { id, type };
  }
}

export function emptyDoc(): HtmlDoc {
  return {
    docVersion: 1,
    page: { size: 'A4', margin: { top: 20, right: 20, bottom: 20, left: 20 } },
    blocks: [],
  };
}

export function isHtmlDoc(v: unknown): v is HtmlDoc {
  if (typeof v !== 'object' || v === null) return false;
  const d = v as Record<string, unknown>;
  return (
    d.docVersion === 1 &&
    typeof d.page === 'object' &&
    d.page !== null &&
    Array.isArray(d.blocks)
  );
}

export function styleDecls(style: BlockStyle | undefined): string {
  if (!style) return '';
  const d: string[] = [];
  if (style.fontSize != null) d.push(`font-size:${style.fontSize}pt`);
  if (style.color) d.push(`color:${style.color}`);
  if (style.align) d.push(`text-align:${style.align}`);
  if (style.marginTop != null) d.push(`margin-top:${style.marginTop}mm`);
  if (style.marginBottom != null) d.push(`margin-bottom:${style.marginBottom}mm`);
  if (style.padding != null) d.push(`padding:${style.padding}mm`);
  if (style.border) d.push(`border:${style.border.width}px ${style.border.style} ${style.border.color}`);
  return d.join(';');
}
```

- [ ] **Step 4: Test ausführen (muss bestehen)**

Run: `npx vitest run src/html-editor/model.test.ts`
Expected: PASS (5 Tests).

- [ ] **Step 5: Commit**

```bash
git add src/html-editor/model.ts src/html-editor/model.test.ts
git commit -m "feat: HtmlDoc-Datenmodell, Block-Factory und styleDecls"
```

---

### Task 3: Editor-State-Controller (`state.ts`)

**Files:**
- Create: `src/html-editor/state.ts`
- Test: `src/html-editor/state.test.ts`

**Interfaces:**
- Consumes: `Block`, `BlockStyle`, `BlockType`, `HtmlDoc`, `PageConfig`, `createBlock` (model).
- Produces: `type Selection = { type: 'none' } | { type: 'block'; id: string } | { type: 'page' }`; `class EditorState` mit `doc`, `selection`, `subscribe(fn): () => void`, strukturellen Mutationen (`addBlock`, `deleteBlock`, `duplicateBlock`, `moveBlock`, `updateBlock`, `updateStyle`, `updatePage`, `select`, `selectPage`, `clearSelection`) und stillen Inhalts-Edits (`setText`, `setCell`, `setItem`). Strukturelle Mutationen + Auswahl rufen `notify()`; stille Edits speichern nur. Alle Mutationen rufen `autosave`.

- [ ] **Step 1: Failing test** (`src/html-editor/state.test.ts`)

```ts
import { describe, it, expect, vi } from 'vitest';
import { EditorState } from './state';
import { emptyDoc } from './model';

describe('EditorState', () => {
  it('addBlock appends, selects, notifies and autosaves', () => {
    const save = vi.fn();
    const onChange = vi.fn();
    const state = new EditorState(emptyDoc(), { autosave: save });
    state.subscribe(onChange);
    const b = state.addBlock('paragraph');
    expect(state.doc.blocks).toHaveLength(1);
    expect(state.selection).toEqual({ type: 'block', id: b.id });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith(state.doc);
  });

  it('deleteBlock removes and clears selection', () => {
    const state = new EditorState(emptyDoc());
    const b = state.addBlock('paragraph');
    state.deleteBlock(b.id);
    expect(state.doc.blocks).toHaveLength(0);
    expect(state.selection).toEqual({ type: 'none' });
  });

  it('moveBlock reorders', () => {
    const state = new EditorState(emptyDoc());
    const a = state.addBlock('heading');
    const b = state.addBlock('paragraph');
    state.moveBlock(1, 0);
    expect(state.doc.blocks[0]!.id).toBe(b.id);
    expect(state.doc.blocks[1]!.id).toBe(a.id);
  });

  it('updateStyle merges into the block style', () => {
    const state = new EditorState(emptyDoc());
    const b = state.addBlock('paragraph');
    state.updateStyle(b.id, { fontSize: 14 });
    const blk = state.doc.blocks[0]!;
    if (blk.type === 'paragraph') expect(blk.style.fontSize).toBe(14);
  });

  it('setText updates content WITHOUT notifying (DOM already reflects)', () => {
    const save = vi.fn();
    const onChange = vi.fn();
    const state = new EditorState(emptyDoc(), { autosave: save });
    const b = state.addBlock('paragraph');
    state.subscribe(onChange);
    onChange.mockClear();
    save.mockClear();
    state.setText(b.id, 'geändert');
    const blk = state.doc.blocks[0]!;
    if (blk.type === 'paragraph') expect(blk.text).toBe('geändert');
    expect(onChange).not.toHaveBeenCalled();
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('updatePage merges page config', () => {
    const state = new EditorState(emptyDoc());
    state.updatePage({ size: 'Letter' });
    expect(state.doc.page.size).toBe('Letter');
  });
});
```

- [ ] **Step 2: Test ausführen (muss fehlschlagen)**

Run: `npx vitest run src/html-editor/state.test.ts`
Expected: FAIL (`Failed to resolve import './state'`).

- [ ] **Step 3: `state.ts` implementieren**

```ts
import type { Block, BlockStyle, BlockType, HtmlDoc, PageConfig } from './model';
import { createBlock } from './model';

export type Selection =
  | { type: 'none' }
  | { type: 'block'; id: string }
  | { type: 'page' };

export interface EditorStateOptions {
  autosave?: (doc: HtmlDoc) => void;
}

export class EditorState {
  private _doc: HtmlDoc;
  private _selection: Selection = { type: 'none' };
  private subscribers = new Set<() => void>();
  private autosave?: (doc: HtmlDoc) => void;

  constructor(doc: HtmlDoc, opts: EditorStateOptions = {}) {
    this._doc = doc;
    this.autosave = opts.autosave;
  }

  get doc(): HtmlDoc {
    return this._doc;
  }

  get selection(): Selection {
    return this._selection;
  }

  subscribe(fn: () => void): () => void {
    this.subscribers.add(fn);
    return () => {
      this.subscribers.delete(fn);
    };
  }

  private notify(): void {
    for (const fn of this.subscribers) fn();
  }

  private saved(): void {
    this.autosave?.(this._doc);
  }

  addBlock(type: BlockType, atIndex?: number): Block {
    const block = createBlock(type);
    const i = atIndex ?? this._doc.blocks.length;
    this._doc.blocks.splice(i, 0, block);
    this._selection = { type: 'block', id: block.id };
    this.saved();
    this.notify();
    return block;
  }

  deleteBlock(id: string): void {
    this._doc.blocks = this._doc.blocks.filter((b) => b.id !== id);
    if (this._selection.type === 'block' && this._selection.id === id) {
      this._selection = { type: 'none' };
    }
    this.saved();
    this.notify();
  }

  duplicateBlock(id: string): void {
    const i = this._doc.blocks.findIndex((b) => b.id === id);
    if (i < 0) return;
    const copy: Block = { ...structuredClone(this._doc.blocks[i]!), id: crypto.randomUUID() };
    this._doc.blocks.splice(i + 1, 0, copy);
    this.saved();
    this.notify();
  }

  moveBlock(fromIndex: number, toIndex: number): void {
    const blocks = this._doc.blocks;
    if (fromIndex < 0 || fromIndex >= blocks.length) return;
    const [moved] = blocks.splice(fromIndex, 1);
    blocks.splice(toIndex, 0, moved!);
    this.saved();
    this.notify();
  }

  updateBlock(id: string, patch: Record<string, unknown>): void {
    const b = this._doc.blocks.find((x) => x.id === id);
    if (!b) return;
    Object.assign(b, patch);
    this.saved();
    this.notify();
  }

  updateStyle(id: string, patch: Partial<BlockStyle>): void {
    const b = this._doc.blocks.find((x) => x.id === id);
    if (!b || !('style' in b)) return;
    b.style = { ...b.style, ...patch };
    this.saved();
    this.notify();
  }

  updatePage(patch: Partial<PageConfig>): void {
    this._doc.page = { ...this._doc.page, ...patch };
    this.saved();
    this.notify();
  }

  select(id: string): void {
    this._selection = { type: 'block', id };
    this.notify();
  }

  selectPage(): void {
    this._selection = { type: 'page' };
    this.notify();
  }

  clearSelection(): void {
    this._selection = { type: 'none' };
    this.notify();
  }

  setText(id: string, text: string): void {
    const b = this._doc.blocks.find((x) => x.id === id);
    if (!b || !('text' in b)) return;
    b.text = text;
    this.saved();
  }

  setCell(id: string, r: number, c: number, text: string): void {
    const b = this._doc.blocks.find((x) => x.id === id);
    if (!b || b.type !== 'table') return;
    const row = b.rows[r];
    if (row && c >= 0 && c < row.length) {
      row[c] = text;
      this.saved();
    }
  }

  setItem(id: string, i: number, text: string): void {
    const b = this._doc.blocks.find((x) => x.id === id);
    if (!b || b.type !== 'list') return;
    if (i >= 0 && i < b.items.length) {
      b.items[i] = text;
      this.saved();
    }
  }
}
```

- [ ] **Step 4: Test ausführen (muss bestehen)**

Run: `npx vitest run src/html-editor/state.test.ts`
Expected: PASS (6 Tests).

- [ ] **Step 5: Commit**

```bash
git add src/html-editor/state.ts src/html-editor/state.test.ts
git commit -m "feat: EditorState-Controller mit Mutationen und Autosave-Verdrahtung"
```

---

### Task 4: WeasyPrint-Export Teil 1 — Gerüst, `@page`, einfache Bausteine

**Files:**
- Create: `src/html-editor/export/htmlExport.ts`
- Test: `src/html-editor/export/htmlExport.test.ts`

**Interfaces:**
- Consumes: `Block`, `HtmlDoc`, `PageConfig`, `styleDecls` (model); `escapeHtml`, `escapeAttr` (shared/escape).
- Produces: `exportHtml(doc: HtmlDoc): string` (rendert vorerst heading/paragraph/divider/spacer/pagebreak; andere Typen → `''`). Interne Helfer `pageCss`, `renderBlock`, `styleAttr`.

- [ ] **Step 1: Failing test** (`src/html-editor/export/htmlExport.test.ts`)

```ts
import { describe, it, expect } from 'vitest';
import { exportHtml } from './htmlExport';
import { emptyDoc } from '../model';
import type { HtmlDoc } from '../model';

function docWith(blocks: HtmlDoc['blocks']): HtmlDoc {
  return { ...emptyDoc(), blocks };
}

describe('htmlExport (part 1)', () => {
  it('emits a standalone document with an @page rule and no script', () => {
    const html = exportHtml(emptyDoc());
    expect(html).toContain('<!doctype html>');
    expect(html).toContain('@page');
    expect(html).toContain('size: A4');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('grid');
  });

  it('renders headings and paragraphs with escaped text', () => {
    const html = exportHtml(
      docWith([
        { id: '1', type: 'heading', level: 2, text: 'Titel <x>', style: {} },
        { id: '2', type: 'paragraph', text: 'Hallo & Co', style: { fontSize: 11 } },
      ]),
    );
    expect(html).toContain('<h2');
    expect(html).toContain('Titel &lt;x&gt;');
    expect(html).toContain('Hallo &amp; Co');
    expect(html).toContain('font-size:11pt');
  });

  it('renders a page break as break-before:page', () => {
    const html = exportHtml(docWith([{ id: '1', type: 'pagebreak' }]));
    expect(html).toContain('break-before:page');
  });
});
```

- [ ] **Step 2: Test ausführen (muss fehlschlagen)**

Run: `npx vitest run src/html-editor/export/htmlExport.test.ts`
Expected: FAIL (`Failed to resolve import './htmlExport'`).

- [ ] **Step 3: `htmlExport.ts` implementieren**

```ts
import type { Block, HtmlDoc, PageConfig } from '../model';
import { styleDecls } from '../model';
import { escapeHtml } from '../../shared/escape';

const SIZE: Record<PageConfig['size'], string> = { A4: 'A4', Letter: 'letter', A5: 'A5' };

function pageCss(page: PageConfig): string {
  const m = page.margin;
  return `@page { size: ${SIZE[page.size]}; margin: ${m.top}mm ${m.right}mm ${m.bottom}mm ${m.left}mm; }`;
}

function styleAttr(decls: string): string {
  return decls ? ` style="${decls}"` : '';
}

function renderBlock(block: Block): string {
  switch (block.type) {
    case 'heading':
      return `<h${block.level}${styleAttr(styleDecls(block.style))}>${escapeHtml(block.text)}</h${block.level}>`;
    case 'paragraph':
      return `<p${styleAttr(styleDecls(block.style))}>${escapeHtml(block.text)}</p>`;
    case 'divider':
      return `<hr${styleAttr(styleDecls(block.style))}>`;
    case 'spacer':
      return `<div style="height:${block.height}mm"></div>`;
    case 'pagebreak':
      return `<div style="break-before:page;page-break-before:always;"></div>`;
    default:
      return '';
  }
}

export function exportHtml(doc: HtmlDoc): string {
  const body = doc.blocks.map(renderBlock).join('\n');
  return `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<style>
${pageCss(doc.page)}
body { font-family: serif; }
</style>
</head>
<body>
${body}
</body>
</html>`;
}
```

`renderBlock` nutzt in dieser Task nur `escapeHtml` (heading/paragraph). Task 5 erweitert die Importzeile auf `escapeAttr, escapeHtml`, sobald die image/table-Fälle dazukommen — so bleibt `noUnusedLocals` in beiden Tasks zufrieden.

- [ ] **Step 4: Test ausführen (muss bestehen)**

Run: `npx vitest run src/html-editor/export/htmlExport.test.ts`
Expected: PASS (3 Tests).

- [ ] **Step 5: Typecheck + Commit**

Run: `npm run typecheck` → sauber.
```bash
git add src/html-editor/export/htmlExport.ts src/html-editor/export/htmlExport.test.ts
git commit -m "feat: HTML-Export Gerüst, @page und einfache Bausteine"
```

---

### Task 5: WeasyPrint-Export Teil 2 — Bild/Tabelle/Liste, Kopf-/Fußzeile, Download

**Files:**
- Modify: `src/html-editor/export/htmlExport.ts`
- Test: `src/html-editor/export/htmlExport-extra.test.ts`

**Interfaces:**
- Consumes: wie Task 4, zusätzlich `escapeAttr`.
- Produces: `renderBlock` deckt jetzt **alle** Baustein-Typen ab; `pageCss` erzeugt Margin-Boxen für Kopf-/Fußzeile inkl. `counter(page)`; neuer Export `downloadHtml(doc: HtmlDoc, filename: string): void`.

- [ ] **Step 1: Failing test** (`src/html-editor/export/htmlExport-extra.test.ts`)

```ts
import { describe, it, expect } from 'vitest';
import { exportHtml } from './htmlExport';
import { emptyDoc } from '../model';
import type { HtmlDoc } from '../model';

function docWith(partial: Partial<HtmlDoc>): HtmlDoc {
  return { ...emptyDoc(), ...partial };
}

describe('htmlExport (part 2)', () => {
  it('embeds an image with its data URL and alt', () => {
    const html = exportHtml(
      docWith({
        blocks: [{ id: '1', type: 'image', src: 'data:image/png;base64,AAA', alt: 'Logo', style: {} }],
      }),
    );
    expect(html).toContain('src="data:image/png;base64,AAA"');
    expect(html).toContain('alt="Logo"');
  });

  it('renders a table with a header row', () => {
    const html = exportHtml(
      docWith({
        blocks: [{ id: '1', type: 'table', headerRow: true, rows: [['A', 'B'], ['c', 'd']], style: {} }],
      }),
    );
    expect(html).toContain('<table');
    expect(html).toContain('<th');
    expect(html).toContain('<td');
    expect(html).not.toContain('grid');
  });

  it('renders an ordered list', () => {
    const html = exportHtml(
      docWith({ blocks: [{ id: '1', type: 'list', ordered: true, items: ['x', 'y'], style: {} }] }),
    );
    expect(html).toContain('<ol');
    expect(html).toContain('<li>x</li>');
  });

  it('emits header/footer margin boxes with page counter', () => {
    const html = exportHtml(
      docWith({
        page: {
          size: 'A4',
          margin: { top: 20, right: 20, bottom: 20, left: 20 },
          header: { text: 'Kopf', align: 'center' },
          footer: { text: 'Seite', align: 'center', showPageNumber: true },
        },
      }),
    );
    expect(html).toContain('@top-center');
    expect(html).toContain('@bottom-center');
    expect(html).toContain('counter(page)');
  });
});
```

- [ ] **Step 2: Test ausführen (muss fehlschlagen)**

Run: `npx vitest run src/html-editor/export/htmlExport-extra.test.ts`
Expected: FAIL (Bild/Tabelle/Liste/Margin-Boxen noch nicht gerendert).

- [ ] **Step 3: `htmlExport.ts` erweitern**

Ersetze die Importzeile durch:
```ts
import { escapeAttr, escapeHtml } from '../../shared/escape';
```

Ersetze `pageCss` durch:
```ts
function marginBox(pos: 'top' | 'bottom', align: 'left' | 'center' | 'right', content: string): string {
  return `@${pos}-${align} { content: ${content}; }`;
}

function pageCss(page: PageConfig): string {
  const m = page.margin;
  const boxes: string[] = [];
  if (page.header) {
    boxes.push(marginBox('top', page.header.align, JSON.stringify(page.header.text)));
  }
  if (page.footer) {
    const content = page.footer.showPageNumber
      ? `${JSON.stringify(page.footer.text + ' ')} counter(page)`
      : JSON.stringify(page.footer.text);
    boxes.push(marginBox('bottom', page.footer.align, content));
  }
  return `@page { size: ${SIZE[page.size]}; margin: ${m.top}mm ${m.right}mm ${m.bottom}mm ${m.left}mm; ${boxes.join(' ')} }`;
}
```

Ersetze `renderBlock` durch die vollständige Variante (alle Typen, kein `default`):
```ts
function renderBlock(block: Block): string {
  switch (block.type) {
    case 'heading':
      return `<h${block.level}${styleAttr(styleDecls(block.style))}>${escapeHtml(block.text)}</h${block.level}>`;
    case 'paragraph':
      return `<p${styleAttr(styleDecls(block.style))}>${escapeHtml(block.text)}</p>`;
    case 'divider':
      return `<hr${styleAttr(styleDecls(block.style))}>`;
    case 'spacer':
      return `<div style="height:${block.height}mm"></div>`;
    case 'pagebreak':
      return `<div style="break-before:page;page-break-before:always;"></div>`;
    case 'image': {
      const width = block.widthPct != null ? `width:${block.widthPct}%;` : '';
      const decls = `${width}${styleDecls(block.style)}`;
      return `<img src="${escapeAttr(block.src)}" alt="${escapeAttr(block.alt)}"${styleAttr(decls)}>`;
    }
    case 'list': {
      const tag = block.ordered ? 'ol' : 'ul';
      const items = block.items.map((it) => `<li>${escapeHtml(it)}</li>`).join('');
      return `<${tag}${styleAttr(styleDecls(block.style))}>${items}</${tag}>`;
    }
    case 'table': {
      const cellBorder = block.style.border
        ? `border:${block.style.border.width}px ${block.style.border.style} ${block.style.border.color};`
        : '';
      const cell = (txt: string, tag: 'td' | 'th') =>
        `<${tag} style="${cellBorder}padding:1mm">${escapeHtml(txt)}</${tag}>`;
      const rowsHtml = block.rows
        .map((row, ri) => {
          const tag: 'td' | 'th' = block.headerRow && ri === 0 ? 'th' : 'td';
          return `<tr>${row.map((c) => cell(c, tag)).join('')}</tr>`;
        })
        .join('');
      return `<table style="border-collapse:collapse;${styleDecls(block.style)}">${rowsHtml}</table>`;
    }
  }
}
```

Hänge `downloadHtml` am Dateiende an:
```ts
export function downloadHtml(doc: HtmlDoc, filename: string): void {
  const blob = new Blob([exportHtml(doc)], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
```

- [ ] **Step 4: Tests ausführen (beide Export-Dateien)**

Run: `npx vitest run src/html-editor/export/`
Expected: PASS (Teil 1: 3, Teil 2: 4).

- [ ] **Step 5: Typecheck + Commit**

Run: `npm run typecheck` → sauber.
```bash
git add src/html-editor/export/htmlExport.ts src/html-editor/export/htmlExport-extra.test.ts
git commit -m "feat: HTML-Export für Bild/Tabelle/Liste, Kopf-/Fußzeile und Download"
```

---

### Task 6: Editor-Render der Bausteine (`blocks.ts`)

**Files:**
- Create: `src/html-editor/blocks.ts`
- Test: `src/html-editor/blocks.test.ts`

**Interfaces:**
- Consumes: `Block`, `styleDecls` (model); `EditorState` (state, für `setText`/`setItem`/`setCell`).
- Produces: `renderBlockEditor(block: Block, state: EditorState): HTMLElement` — erzeugt für jeden Baustein einen Editor-DOM-Knoten; Text/Überschrift/Tabellenzellen/Listenpunkte sind `contenteditable` und schreiben über die stillen State-Methoden zurück.

- [ ] **Step 1: Failing test** (`src/html-editor/blocks.test.ts`)

```ts
import { describe, it, expect } from 'vitest';
import { renderBlockEditor } from './blocks';
import { EditorState } from './state';
import { emptyDoc } from './model';

describe('renderBlockEditor', () => {
  it('renders an editable paragraph and writes edits back to state', () => {
    const state = new EditorState(emptyDoc());
    const b = state.addBlock('paragraph');
    const el = renderBlockEditor(state.doc.blocks[0]!, state);
    expect(el.tagName).toBe('P');
    expect(el.getAttribute('contenteditable')).toBe('true');
    el.textContent = 'neu';
    el.dispatchEvent(new Event('input'));
    const blk = state.doc.blocks[0]!;
    if (blk.type === 'paragraph') expect(blk.text).toBe('neu');
    void b;
  });

  it('renders a placeholder for an image without src', () => {
    const state = new EditorState(emptyDoc());
    state.addBlock('image');
    const el = renderBlockEditor(state.doc.blocks[0]!, state);
    expect(el.className).toContain('block-image-empty');
  });

  it('renders a table with a header row first', () => {
    const state = new EditorState(emptyDoc());
    state.addBlock('table');
    const el = renderBlockEditor(state.doc.blocks[0]!, state);
    expect(el.tagName).toBe('TABLE');
    expect(el.querySelector('th')).toBeTruthy();
  });
});
```

- [ ] **Step 2: Test ausführen (muss fehlschlagen)**

Run: `npx vitest run src/html-editor/blocks.test.ts`
Expected: FAIL (`Failed to resolve import './blocks'`).

- [ ] **Step 3: `blocks.ts` implementieren**

```ts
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
          cell.style.border = '1px solid #ccc';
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
```

- [ ] **Step 4: Test ausführen (muss bestehen)**

Run: `npx vitest run src/html-editor/blocks.test.ts`
Expected: PASS (3 Tests).

- [ ] **Step 5: Commit**

```bash
git add src/html-editor/blocks.ts src/html-editor/blocks.test.ts
git commit -m "feat: Editor-Render der Bausteine mit Inline-Bearbeitung"
```

---

### Task 7: Canvas (`canvas.ts`)

**Files:**
- Create: `src/html-editor/canvas.ts`
- Test: `src/html-editor/canvas.test.ts`

**Interfaces:**
- Consumes: `EditorState` (state); `renderBlockEditor` (blocks).
- Produces: `mountCanvas(container: HTMLElement, state: EditorState): void` — rendert eine Seitenfläche (`.he-page[data-size]`) mit je Baustein einem `.he-block`-Wrapper (Auswahl per Klick, Duplizieren/Löschen-Buttons, Drag-&-Drop-Reihenfolge); abonniert den State und re-rendert bei strukturellen Änderungen.

- [ ] **Step 1: Failing test** (`src/html-editor/canvas.test.ts`)

```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { mountCanvas } from './canvas';
import { EditorState } from './state';
import { emptyDoc } from './model';

describe('mountCanvas', () => {
  let container: HTMLElement;
  beforeEach(() => {
    document.body.innerHTML = '<div id="c"></div>';
    container = document.querySelector('#c')!;
  });

  it('renders one .he-block per block and re-renders on add', () => {
    const state = new EditorState(emptyDoc());
    mountCanvas(container, state);
    expect(container.querySelectorAll('.he-block')).toHaveLength(0);
    state.addBlock('paragraph');
    expect(container.querySelectorAll('.he-block')).toHaveLength(1);
  });

  it('selects a block when its wrapper is clicked', () => {
    const state = new EditorState(emptyDoc());
    const b = state.addBlock('paragraph');
    mountCanvas(container, state);
    container.querySelector<HTMLElement>('.he-block')!.click();
    expect(state.selection).toEqual({ type: 'block', id: b.id });
  });

  it('deletes a block via its delete button', () => {
    const state = new EditorState(emptyDoc());
    state.addBlock('paragraph');
    mountCanvas(container, state);
    container.querySelector<HTMLButtonElement>('.he-block__tools button[data-action="delete"]')!.click();
    expect(state.doc.blocks).toHaveLength(0);
  });
});
```

- [ ] **Step 2: Test ausführen (muss fehlschlagen)**

Run: `npx vitest run src/html-editor/canvas.test.ts`
Expected: FAIL (`Failed to resolve import './canvas'`).

- [ ] **Step 3: `canvas.ts` implementieren**

```ts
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
        if (!Number.isNaN(from)) state.moveBlock(from, index);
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
```

- [ ] **Step 4: Test ausführen (muss bestehen)**

Run: `npx vitest run src/html-editor/canvas.test.ts`
Expected: PASS (3 Tests).

- [ ] **Step 5: Commit**

```bash
git add src/html-editor/canvas.ts src/html-editor/canvas.test.ts
git commit -m "feat: Canvas mit Auswahl, Drag-&-Drop und Baustein-Werkzeugen"
```

---

### Task 8: Baustein-Palette (`palette.ts`)

**Files:**
- Create: `src/html-editor/palette.ts`
- Test: `src/html-editor/palette.test.ts`

**Interfaces:**
- Consumes: `EditorState` (state); `BlockType` (model).
- Produces: `mountPalette(container: HTMLElement, state: EditorState): void` — rendert je Baustein-Typ einen Button (`.he-palette__item[data-type]`); Klick fügt einen Baustein dieses Typs hinzu.

- [ ] **Step 1: Failing test** (`src/html-editor/palette.test.ts`)

```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { mountPalette } from './palette';
import { EditorState } from './state';
import { emptyDoc } from './model';

describe('mountPalette', () => {
  let container: HTMLElement;
  beforeEach(() => {
    document.body.innerHTML = '<div id="p"></div>';
    container = document.querySelector('#p')!;
  });

  it('renders one button per block type', () => {
    mountPalette(container, new EditorState(emptyDoc()));
    expect(container.querySelectorAll('.he-palette__item')).toHaveLength(8);
  });

  it('adds a block of the clicked type', () => {
    const state = new EditorState(emptyDoc());
    mountPalette(container, state);
    container.querySelector<HTMLButtonElement>('[data-type="table"]')!.click();
    expect(state.doc.blocks[0]!.type).toBe('table');
  });
});
```

- [ ] **Step 2: Test ausführen (muss fehlschlagen)**

Run: `npx vitest run src/html-editor/palette.test.ts`
Expected: FAIL (`Failed to resolve import './palette'`).

- [ ] **Step 3: `palette.ts` implementieren**

```ts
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
```

- [ ] **Step 4: Test ausführen (muss bestehen)**

Run: `npx vitest run src/html-editor/palette.test.ts`
Expected: PASS (2 Tests).

- [ ] **Step 5: Commit**

```bash
git add src/html-editor/palette.ts src/html-editor/palette.test.ts
git commit -m "feat: Baustein-Palette zum Einfügen"
```

---

### Task 9: Eigenschaften-Panel Teil 1 — Block-Styles + baustein-spezifisch

**Files:**
- Create: `src/html-editor/properties.ts`
- Test: `src/html-editor/properties.test.ts`

**Interfaces:**
- Consumes: `EditorState`, `Selection` (state); `Block` (model).
- Produces: `mountProperties(container: HTMLElement, state: EditorState): void` — abonniert den State; rendert je nach Auswahl: `none` → Hinweis; `block` → Style-Regler (Schriftgröße, Farbe, Ausrichtung, Abstände, Rahmen) + baustein-spezifische Felder; `page` → vorerst Platzhalter (in Task 10 ausgebaut). Interner Helfer `labeled(labelText, input)`.

- [ ] **Step 1: Failing test** (`src/html-editor/properties.test.ts`)

```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { mountProperties } from './properties';
import { EditorState } from './state';
import { emptyDoc } from './model';

describe('mountProperties (block)', () => {
  let container: HTMLElement;
  beforeEach(() => {
    document.body.innerHTML = '<div id="props"></div>';
    container = document.querySelector('#props')!;
  });

  it('shows a hint when nothing is selected', () => {
    mountProperties(container, new EditorState(emptyDoc()));
    expect(container.textContent).toContain('Nichts ausgewählt');
  });

  it('edits font size of the selected block', () => {
    const state = new EditorState(emptyDoc());
    const b = state.addBlock('paragraph');
    mountProperties(container, state);
    const input = container.querySelector<HTMLInputElement>('[data-prop="fontSize"]')!;
    input.value = '18';
    input.dispatchEvent(new Event('change'));
    const blk = state.doc.blocks[0]!;
    expect(blk.type).toBe('paragraph');
    if (blk.type === 'paragraph') expect(blk.style.fontSize).toBe(18);
    void b;
  });

  it('changes heading level', () => {
    const state = new EditorState(emptyDoc());
    state.addBlock('heading');
    mountProperties(container, state);
    const sel = container.querySelector<HTMLSelectElement>('[data-prop="level"]')!;
    sel.value = '3';
    sel.dispatchEvent(new Event('change'));
    const blk = state.doc.blocks[0]!;
    expect(blk.type).toBe('heading');
    if (blk.type === 'heading') expect(blk.level).toBe(3);
  });
});
```

- [ ] **Step 2: Test ausführen (muss fehlschlagen)**

Run: `npx vitest run src/html-editor/properties.test.ts`
Expected: FAIL (`Failed to resolve import './properties'`).

- [ ] **Step 3: `properties.ts` implementieren**

```ts
import type { EditorState } from './state';
import type { Block } from './model';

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
  align.addEventListener('change', () => state.updateStyle(block.id, { align: align.value as never }));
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
    container.innerHTML = '<h2 class="he-panel__title">Eigenschaften</h2>';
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
    // sel.type === 'page' → in Task 10 ausgebaut
  };
  state.subscribe(render);
  render();
}
```

- [ ] **Step 4: Test ausführen (muss bestehen)**

Run: `npx vitest run src/html-editor/properties.test.ts`
Expected: PASS (3 Tests).

- [ ] **Step 5: Commit**

```bash
git add src/html-editor/properties.ts src/html-editor/properties.test.ts
git commit -m "feat: Eigenschaften-Panel mit Block-Styles und baustein-spezifischen Feldern"
```

---

### Task 10: Eigenschaften-Panel Teil 2 — Seiten-Konfiguration

**Files:**
- Modify: `src/html-editor/properties.ts`
- Test: `src/html-editor/properties-page.test.ts`

**Interfaces:**
- Consumes: wie Task 9.
- Produces: Bei `selection.type === 'page'` zeigt `mountProperties` Seitengröße, Ränder (oben/rechts/unten/links), Kopfzeile (Text + Ausrichtung) und Fußzeile (Text + Ausrichtung + Seitenzahl); Änderungen rufen `updatePage`.

- [ ] **Step 1: Failing test** (`src/html-editor/properties-page.test.ts`)

```ts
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
});
```

- [ ] **Step 2: Test ausführen (muss fehlschlagen)**

Run: `npx vitest run src/html-editor/properties-page.test.ts`
Expected: FAIL (kein `[data-prop="size"]`, da `page`-Zweig leer).

- [ ] **Step 3: Seiten-Zweig in `properties.ts` ergänzen**

Füge oberhalb von `mountProperties` diese Funktion ein:
```ts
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
  size.addEventListener('change', () => state.updatePage({ size: size.value as never }));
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
    state.updatePage({ header: headerText.value ? { text: headerText.value, align: page.header?.align ?? 'center' } : undefined }),
  );
  container.append(labeled('Kopfzeile', headerText));

  const footerText = document.createElement('input');
  footerText.type = 'text';
  footerText.dataset.prop = 'footerText';
  footerText.value = page.footer?.text ?? '';
  footerText.addEventListener('change', () =>
    state.updatePage({
      footer: {
        text: footerText.value,
        align: page.footer?.align ?? 'center',
        showPageNumber: page.footer?.showPageNumber ?? false,
      },
    }),
  );
  container.append(labeled('Fußzeile', footerText));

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
```

Ersetze im `render` von `mountProperties` den Kommentar `// sel.type === 'page' → in Task 10 ausgebaut` durch:
```ts
    if (sel.type === 'page') {
      pageControls(container, state);
    }
```

- [ ] **Step 4: Tests ausführen (Block + Page)**

Run: `npx vitest run src/html-editor/properties.test.ts src/html-editor/properties-page.test.ts`
Expected: PASS (3 + 3).

- [ ] **Step 5: Commit**

```bash
git add src/html-editor/properties.ts src/html-editor/properties-page.test.ts
git commit -m "feat: Seiten-Konfiguration im Eigenschaften-Panel"
```

---

### Task 11: Editor-Verdrahtung, Layout-CSS, Entry umstellen

**Files:**
- Create: `src/html-editor/htmlEditor.ts`, `src/html-editor/htmlEditor.css`
- Modify: `src/html-editor/main.ts`
- Test: `src/html-editor/htmlEditor.test.ts`

**Interfaces:**
- Consumes: `EditorRenderer` (shared/editorPage); `emptyDoc`, `isHtmlDoc` (model); `EditorState` (state); `mountPalette` (palette); `mountCanvas` (canvas); `mountProperties` (properties); `downloadHtml` (export/htmlExport).
- Produces: `renderHtmlEditor: EditorRenderer` — baut das 3-Spalten-Layout, instanziiert `EditorState` aus `record.data` (oder `emptyDoc` bei ungültigem/fehlendem Doc), mountet Palette/Canvas/Eigenschaften und verdrahtet den Export-Button.

- [ ] **Step 1: Failing test** (`src/html-editor/htmlEditor.test.ts`)

```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { renderHtmlEditor } from './htmlEditor';
import type { ProjectRecord } from '../shared/types';

function ctx(data: unknown) {
  const root = document.querySelector<HTMLElement>('#app')!;
  const record: ProjectRecord = { id: 'p1', type: 'html', schemaVersion: 1, data };
  return {
    root,
    id: 'p1',
    record,
    meta: { id: 'p1', type: 'html' as const, name: 'Doc', createdAt: 0, updatedAt: 0 },
    autosaver: { schedule: () => {}, flush: async () => {} },
  };
}

describe('renderHtmlEditor', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="app"></div>';
  });

  it('mounts palette, canvas and properties', () => {
    renderHtmlEditor(ctx(null));
    expect(document.querySelector('.he-palette')).toBeTruthy();
    expect(document.querySelector('.he-canvas')).toBeTruthy();
    expect(document.querySelector('.he-properties')).toBeTruthy();
  });

  it('inserting from the palette shows a block in the canvas', () => {
    renderHtmlEditor(ctx(null));
    document.querySelector<HTMLButtonElement>('.he-palette [data-type="paragraph"]')!.click();
    expect(document.querySelectorAll('.he-canvas .he-block')).toHaveLength(1);
  });

  it('loads an existing valid document', () => {
    const doc = { docVersion: 1, page: { size: 'A4', margin: { top: 20, right: 20, bottom: 20, left: 20 } }, blocks: [
      { id: 'b1', type: 'paragraph', text: 'X', style: {} },
    ] };
    renderHtmlEditor(ctx(doc));
    expect(document.querySelectorAll('.he-canvas .he-block')).toHaveLength(1);
  });
});
```

- [ ] **Step 2: Test ausführen (muss fehlschlagen)**

Run: `npx vitest run src/html-editor/htmlEditor.test.ts`
Expected: FAIL (`Failed to resolve import './htmlEditor'`).

- [ ] **Step 3: `htmlEditor.ts` implementieren**

```ts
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
```

- [ ] **Step 4: Test ausführen (muss bestehen)**

Run: `npx vitest run src/html-editor/htmlEditor.test.ts`
Expected: PASS (3 Tests).

- [ ] **Step 5: Layout-CSS anlegen** (`src/html-editor/htmlEditor.css`)

```css
.he {
  display: grid;
  grid-template-columns: 200px 1fr 260px;
  gap: 1px;
  height: calc(100vh - 56px);
  background: var(--color-border);
}

.he-panel {
  background: var(--color-surface);
  padding: var(--space);
  overflow-y: auto;
}

.he-panel__title {
  margin: 0 0 var(--space);
  font-size: 1rem;
}

.he-palette__item {
  display: block;
  width: 100%;
  margin-bottom: 6px;
  padding: 8px;
  text-align: left;
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  background: var(--color-bg);
  color: var(--color-text);
  cursor: pointer;
}

.he-main {
  background: var(--color-bg);
  overflow-y: auto;
}

.he-toolbar {
  padding: var(--space);
  border-bottom: 1px solid var(--color-border);
}

.he-export {
  padding: 8px 14px;
  border: none;
  border-radius: var(--radius);
  background: var(--color-accent);
  color: var(--color-accent-contrast);
  cursor: pointer;
}

.he-canvas {
  padding: calc(var(--space) * 3);
  display: flex;
  justify-content: center;
}

.he-page {
  width: 210mm;
  min-height: 297mm;
  padding: 20mm;
  background: #fff;
  color: #000;
  box-shadow: 0 1px 6px rgba(0, 0, 0, 0.2);
}

.he-page[data-size='A5'] { width: 148mm; min-height: 210mm; }
.he-page[data-size='Letter'] { width: 216mm; min-height: 279mm; }

.he-block {
  position: relative;
  border: 1px solid transparent;
}

.he-block--selected {
  border-color: var(--color-accent);
}

.he-block__tools {
  position: absolute;
  top: -1px;
  right: -1px;
  display: none;
  gap: 4px;
}

.he-block:hover .he-block__tools,
.he-block--selected .he-block__tools {
  display: flex;
}

.he-block__tools button {
  font-size: 0.75rem;
  cursor: pointer;
}

.he-field {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-bottom: 8px;
  font-size: 0.85rem;
}

.block-image-empty,
.block-pagebreak {
  padding: var(--space);
  text-align: center;
  color: #888;
  border: 1px dashed #bbb;
}
```

- [ ] **Step 6: Entry umstellen** (`src/html-editor/main.ts`)

```ts
import '../shared/styles/tokens.css';
import '../shared/styles/base.css';
import './htmlEditor.css';
import { bootEditorPage } from '../shared/editorPage';
import { renderHtmlEditor } from './htmlEditor';

void bootEditorPage('html', renderHtmlEditor);
```

- [ ] **Step 7: Volle Suite, Typecheck, Build**

Run: `npm run typecheck && npx vitest run && npm run build`
Expected: typecheck sauber; alle Tests PASS; Build erzeugt `dist/html-editor/index.html`.

- [ ] **Step 8: Commit**

```bash
git add src/html-editor/htmlEditor.ts src/html-editor/htmlEditor.css src/html-editor/htmlEditor.test.ts src/html-editor/main.ts
git commit -m "feat: HTML-Editor verdrahten (Layout, Export-Button, Entry)"
```

---

## Self-Review

**1. Spec-Abdeckung** (gegen `docs/superpowers/specs/2026-06-22-html-editor-design.md`):

| Spec-Abschnitt | Task |
|---|---|
| A — Datenmodell (`HtmlDoc`, `Block`, `PageConfig`, `BlockStyle`) | Task 2 |
| B — Modulstruktur (model/state/canvas/blocks/palette/properties/export/htmlEditor) | Tasks 2–11 |
| C — Boot-Refactor (Lader mit Render-Callback, LaTeX behält Platzhalter) | Task 1 |
| D — WeasyPrint-Export (@page, Kopf-/Fußzeile, Seitenumbruch, base64, kein JS/Grid) | Tasks 4–5 |
| E — Bearbeitung (contenteditable, Bild-Upload, Tabelle/Liste, Auswahl, Drag-&-Drop) | Tasks 6–9 |
| F — Fehlerbehandlung (ungültiges Doc → emptyDoc; großes Bild → Warnung; leerer Export) | Task 11 (`isHtmlDoc`-Fallback), Task 9 (Bild-Warnung), Tasks 4–5 (leerer Export valide) |
| G — Tests (model/state/export/properties/Round-Trip/DOM-Integration) | Tasks 2–11 |
| Voller Baustein-Satz inkl. Tabelle + Kopf-/Fußzeile | Tasks 2 (Modell), 5 (Export), 6 (Editor), 9–10 (Eigenschaften) |
| Block-Ebenen-Formatierung (Klartext, Styling übers Panel) | Tasks 6 (contenteditable Klartext), 9 (Style-Panel) |

Hinweis Round-Trip: Das Laden eines gespeicherten Dokuments wird in Task 11
(`isHtmlDoc(record.data) ? record.data : emptyDoc()`) und im Test „loads an existing
valid document" abgedeckt; Speichern erfolgt über die Autosave-Verdrahtung des
`EditorState` (Task 3, getestet) und den Lader (Task 1). Ein expliziter
Storage-Round-Trip ist durch die Fundament-Tests (`storage.test.ts`) bereits gesichert.

**2. Placeholder-Scan:** Keine „TBD"/„TODO"/„später"; jeder Code-Schritt enthält
vollständigen Code. Der einzige bewusste Zwischenschritt (Task 4 importiert nur
`escapeHtml`, Task 5 erweitert auf `escapeAttr, escapeHtml`) ist explizit als
Korrektur ausgewiesen, kein offener Platzhalter.

**3. Typ-Konsistenz:** Über Tasks hinweg geprüft — `HtmlDoc`/`Block`/`BlockStyle`/
`PageConfig`/`BlockType`/`Align`; `createBlock`/`emptyDoc`/`isHtmlDoc`/`styleDecls`;
`EditorState` mit `doc`/`selection`/`subscribe`/`addBlock`/`deleteBlock`/
`duplicateBlock`/`moveBlock`/`updateBlock`/`updateStyle`/`updatePage`/`select`/
`selectPage`/`clearSelection`/`setText`/`setCell`/`setItem`; `Selection`-Union;
`renderBlockEditor`; `mountCanvas`/`mountPalette`/`mountProperties`; `exportHtml`/
`downloadHtml`; `EditorRenderer`/`EditorContext`/`bootEditorPage`/`placeholderRenderer`.
CSS-Klassen konsistent: `.he`, `.he-palette`, `.he-canvas`, `.he-properties`,
`.he-block`, `.he-block__tools`, `.he-panel__title`, `.he-palette__item`,
`.he-field`, `data-type`, `data-prop`, `data-action`.
