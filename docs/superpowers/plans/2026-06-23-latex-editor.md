# LaTeX-Editor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Baut den code-basierten LaTeX-Editor (`/latex-editor/`): CodeMirror-6-Quelltext-Editor mit LaTeX-Highlighting, einfügbaren Code-Bausteinen und – als zentralem Feature – einem grafischen MathLive-Formel-Editor (visuell → LaTeX, selektions-basierter Round-Trip), plus `.tex`-Export.

**Architecture:** Der `.tex`-Quelltext ist der opake `data`-Payload (`LatexDoc { docVersion, source }`). Die Kern-Logik (Modell, Snippets, Formel-Wrapping, Palette) ist bibliotheksunabhängig und voll getestet; CodeMirror und MathLive docken nur dünn an. MathLive wird **lazy** geladen (dynamischer Import beim Öffnen des Formel-Editors), damit kein Test es im Modulgraphen zieht und das Bundle gesplittet bleibt.

**Tech Stack:** Vanilla TypeScript, CodeMirror 6 (`codemirror` + `@codemirror/legacy-modes` stex), MathLive, Vitest + happy-dom. Wiederverwendung aus dem Fundament: Storage-Fassade, `createAutosaver`, `<app-header>`, `bootEditorPage`/`EditorRenderer`.

## Global Constraints

- **Rein statisch:** kein Backend; **keine** clientseitige LaTeX-Kompilierung (Basis-Stufe). Gesamtdokument wird nach Export lokal kompiliert.
- **Vanilla TS**; UI-Texte Deutsch, Code-Bezeichner Englisch.
- **Persistenz nur über die Storage-Fassade** (Autosave-Callback); kein direkter localStorage/IndexedDB-Zugriff.
- **`data`-Payload** = `LatexDoc { docVersion: 1; source: string }` (opak).
- **Neue Abhängigkeiten:** `codemirror`, `@codemirror/state`, `@codemirror/language`, `@codemirror/legacy-modes`, `mathlive`. Sie laden nur auf der `/latex-editor/`-Seite (MathLive zusätzlich code-gesplittet via dynamischem Import).
- **DOM** wird via `document.createElement` gebaut (kein `innerHTML` für dynamische Daten; Snippet-Labels sind statisch).
- **Test-Strategie:** Kernlogik (`model`/`snippets`/`wrap`/`palette`/`export`/`formulaModal`) voll in happy-dom getestet. CodeMirror braucht ein `ResizeObserver`-Shim (in `test/setup.ts`); MathLive wird **nie** in Tests konstruiert (lazy import + Stub-`fieldFactory`). Integration via `npm run build` + manuellem Lauf.
- TDD; Vitest + happy-dom; `npm run typecheck` **und** `npm test` müssen grün sein (CI gated beides vor dem Build). Node 20+. Fokus-Test: `npx vitest run <pfad>`.

---

### Task 1: Abhängigkeiten + CodeMirror-Test-Shim

**Files:**
- Modify: `package.json`
- Modify: `test/setup.ts`

**Interfaces:**
- Consumes: nichts.
- Produces: installierte Bibliotheken; ein `ResizeObserver`-No-op-Shim im Test-Setup, damit CodeMirror 6 in happy-dom konstruiert werden kann.

- [ ] **Step 1: Abhängigkeiten zu `package.json` hinzufügen**

Füge in `"dependencies"` (alphabetisch sinnvoll) hinzu:
```json
    "@codemirror/language": "^6.0.0",
    "@codemirror/legacy-modes": "^6.0.0",
    "@codemirror/state": "^6.0.0",
    "codemirror": "^6.0.0",
    "idb": "^8.0.0",
    "mathlive": "^0.105.0"
```
(Die `idb`-Zeile existiert bereits — nicht doppeln; nur die fünf neuen Pakete ergänzen.)

- [ ] **Step 2: Installieren**

Run: `npm install`
Expected: legt die Pakete an, kein Fehler. Falls eine der gepinnten Versionen nicht auflösbar ist, installiere die nächste kompatible (`npm install <pkg>@latest`) und notiere die Abweichung.

- [ ] **Step 3: `ResizeObserver`-Shim in `test/setup.ts` ergänzen**

Hänge ans Ende von `test/setup.ts` an:
```ts
// CodeMirror 6 benötigt ResizeObserver; happy-dom liefert es nicht.
if (!('ResizeObserver' in globalThis)) {
  class ResizeObserverStub {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  (globalThis as { ResizeObserver?: unknown }).ResizeObserver = ResizeObserverStub;
}
```

- [ ] **Step 4: Bestehende Tests + Build prüfen** (nichts kaputt gemacht)

Run: `npx vitest run && npm run build`
Expected: alle bestehenden Tests PASS; Build erzeugt die drei HTML-Outputs.

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json test/setup.ts
git commit -m "chore: CodeMirror/MathLive-Abhängigkeiten + ResizeObserver-Test-Shim"
```

---

### Task 2: Datenmodell (`model.ts`)

**Files:**
- Create: `src/latex-editor/model.ts`
- Test: `src/latex-editor/model.test.ts`

**Interfaces:**
- Consumes: nichts.
- Produces: `interface LatexDoc { docVersion: 1; source: string }`; `emptyDoc(): LatexDoc`; `isLatexDoc(v: unknown): v is LatexDoc`; `loadSource(data: unknown): string`.

- [ ] **Step 1: Failing test** (`src/latex-editor/model.test.ts`)

```ts
import { describe, it, expect } from 'vitest';
import { emptyDoc, isLatexDoc, loadSource } from './model';

describe('latex model', () => {
  it('emptyDoc is version 1 with a documentclass skeleton', () => {
    const d = emptyDoc();
    expect(d.docVersion).toBe(1);
    expect(d.source).toContain('\\documentclass');
  });

  it('isLatexDoc accepts a valid doc and rejects junk', () => {
    expect(isLatexDoc(emptyDoc())).toBe(true);
    expect(isLatexDoc({ docVersion: 1 })).toBe(false);
    expect(isLatexDoc({ docVersion: 2, source: 'x' })).toBe(false);
    expect(isLatexDoc(null)).toBe(false);
    expect(isLatexDoc('x')).toBe(false);
  });

  it('loadSource reads from a LatexDoc, a bare string, or falls back', () => {
    expect(loadSource({ docVersion: 1, source: 'A' })).toBe('A');
    expect(loadSource('alt-string')).toBe('alt-string');
    expect(loadSource(null)).toContain('\\documentclass');
    expect(loadSource({})).toContain('\\documentclass');
    expect(loadSource('')).toContain('\\documentclass');
  });
});
```

- [ ] **Step 2: Test ausführen (muss fehlschlagen)**

Run: `npx vitest run src/latex-editor/model.test.ts`
Expected: FAIL (`Failed to resolve import './model'`).

- [ ] **Step 3: `model.ts` implementieren**

```ts
export interface LatexDoc {
  docVersion: 1;
  source: string;
}

const DEFAULT_SOURCE = `\\documentclass{article}

\\begin{document}

\\end{document}
`;

export function emptyDoc(): LatexDoc {
  return { docVersion: 1, source: DEFAULT_SOURCE };
}

export function isLatexDoc(v: unknown): v is LatexDoc {
  if (typeof v !== 'object' || v === null) return false;
  const d = v as Record<string, unknown>;
  return d.docVersion === 1 && typeof d.source === 'string';
}

export function loadSource(data: unknown): string {
  if (isLatexDoc(data)) return data.source;
  if (typeof data === 'string' && data.length > 0) return data;
  return DEFAULT_SOURCE;
}
```

- [ ] **Step 4: Test ausführen (muss bestehen)**

Run: `npx vitest run src/latex-editor/model.test.ts`
Expected: PASS (3 Tests).

- [ ] **Step 5: Typecheck + Commit**

Run: `npm run typecheck` → sauber.
```bash
git add src/latex-editor/model.ts src/latex-editor/model.test.ts
git commit -m "feat: LatexDoc-Datenmodell mit tolerantem loadSource"
```

---

### Task 3: Code-Bausteine (`snippets.ts`)

**Files:**
- Create: `src/latex-editor/snippets.ts`
- Test: `src/latex-editor/snippets.test.ts`

**Interfaces:**
- Consumes: nichts.
- Produces: `interface Snippet { id: string; label: string; code: string }`; `const LATEX_SNIPPETS: Snippet[]` (12 Einträge laut Spec).

- [ ] **Step 1: Failing test** (`src/latex-editor/snippets.test.ts`)

```ts
import { describe, it, expect } from 'vitest';
import { LATEX_SNIPPETS } from './snippets';

describe('snippets', () => {
  it('offers the full set of building blocks', () => {
    const ids = LATEX_SNIPPETS.map((s) => s.id);
    expect(ids).toEqual([
      'document', 'section', 'subsection', 'itemize', 'tabular',
      'figure', 'quote', 'equation', 'align', 'matrix', 'ref', 'cite',
    ]);
  });

  it('each snippet has a German label and code', () => {
    for (const s of LATEX_SNIPPETS) {
      expect(s.label.length).toBeGreaterThan(0);
      expect(s.code.length).toBeGreaterThan(0);
    }
  });

  it('the equation and document snippets contain the expected LaTeX', () => {
    const eq = LATEX_SNIPPETS.find((s) => s.id === 'equation')!;
    expect(eq.code).toContain('\\begin{equation}');
    const doc = LATEX_SNIPPETS.find((s) => s.id === 'document')!;
    expect(doc.code).toContain('\\documentclass');
    expect(doc.code).toContain('\\begin{document}');
  });
});
```

- [ ] **Step 2: Test ausführen (muss fehlschlagen)**

Run: `npx vitest run src/latex-editor/snippets.test.ts`
Expected: FAIL (`Failed to resolve import './snippets'`).

- [ ] **Step 3: `snippets.ts` implementieren**

```ts
export interface Snippet {
  id: string;
  label: string;
  code: string;
}

export const LATEX_SNIPPETS: Snippet[] = [
  {
    id: 'document',
    label: 'Dokumentgerüst',
    code: '\\documentclass{article}\n\\begin{document}\n\n\\end{document}\n',
  },
  { id: 'section', label: 'Abschnitt', code: '\\section{}\n' },
  { id: 'subsection', label: 'Unterabschnitt', code: '\\subsection{}\n' },
  {
    id: 'itemize',
    label: 'Liste',
    code: '\\begin{itemize}\n  \\item \n\\end{itemize}\n',
  },
  {
    id: 'tabular',
    label: 'Tabelle',
    code: '\\begin{tabular}{ll}\n  a & b \\\\\n  c & d \\\\\n\\end{tabular}\n',
  },
  {
    id: 'figure',
    label: 'Abbildung',
    code: '\\begin{figure}[h]\n  \\centering\n  \\includegraphics{}\n  \\caption{}\n\\end{figure}\n',
  },
  { id: 'quote', label: 'Zitat', code: '\\begin{quote}\n\n\\end{quote}\n' },
  {
    id: 'equation',
    label: 'Formel (equation)',
    code: '\\begin{equation}\n  \n\\end{equation}\n',
  },
  {
    id: 'align',
    label: 'Formeln (align)',
    code: '\\begin{align}\n  \n\\end{align}\n',
  },
  {
    id: 'matrix',
    label: 'Matrix',
    code: '\\begin{pmatrix}\n  a & b \\\\\n  c & d\n\\end{pmatrix}\n',
  },
  { id: 'ref', label: 'Referenz (\\ref)', code: '\\ref{}' },
  { id: 'cite', label: 'Zitat (\\cite)', code: '\\cite{}' },
];
```

- [ ] **Step 4: Test ausführen (muss bestehen)**

Run: `npx vitest run src/latex-editor/snippets.test.ts`
Expected: PASS (3 Tests).

- [ ] **Step 5: Commit**

```bash
git add src/latex-editor/snippets.ts src/latex-editor/snippets.test.ts
git commit -m "feat: LaTeX-Baustein-Snippets (voller Satz)"
```

---

### Task 4: Formel-Logik (`formula/wrap.ts`)

**Files:**
- Create: `src/latex-editor/formula/wrap.ts`
- Test: `src/latex-editor/formula/wrap.test.ts`

**Interfaces:**
- Consumes: nichts.
- Produces: `type FormulaMode = 'inline' | 'display'`; `wrapFormula(latex: string, mode: FormulaMode): string`; `stripDelimiters(text: string): { latex: string; mode: FormulaMode | 'raw' }`.

- [ ] **Step 1: Failing test** (`src/latex-editor/formula/wrap.test.ts`)

```ts
import { describe, it, expect } from 'vitest';
import { wrapFormula, stripDelimiters } from './wrap';

describe('wrapFormula', () => {
  it('wraps inline with $…$', () => {
    expect(wrapFormula('a+b', 'inline')).toBe('$a+b$');
  });
  it('wraps display with \\[…\\]', () => {
    expect(wrapFormula('a+b', 'display')).toBe('\\[a+b\\]');
  });
});

describe('stripDelimiters', () => {
  it('strips inline $…$', () => {
    expect(stripDelimiters('$x^2$')).toEqual({ latex: 'x^2', mode: 'inline' });
  });
  it('strips display \\[…\\]', () => {
    expect(stripDelimiters('\\[x^2\\]')).toEqual({ latex: 'x^2', mode: 'display' });
  });
  it('strips $$…$$ as display', () => {
    expect(stripDelimiters('$$x$$')).toEqual({ latex: 'x', mode: 'display' });
  });
  it('strips inline \\(…\\)', () => {
    expect(stripDelimiters('\\(y\\)')).toEqual({ latex: 'y', mode: 'inline' });
  });
  it('returns raw when there are no delimiters', () => {
    expect(stripDelimiters('z')).toEqual({ latex: 'z', mode: 'raw' });
  });
});
```

- [ ] **Step 2: Test ausführen (muss fehlschlagen)**

Run: `npx vitest run src/latex-editor/formula/wrap.test.ts`
Expected: FAIL (`Failed to resolve import './wrap'`).

- [ ] **Step 3: `wrap.ts` implementieren**

```ts
export type FormulaMode = 'inline' | 'display';

export function wrapFormula(latex: string, mode: FormulaMode): string {
  return mode === 'inline' ? `$${latex}$` : `\\[${latex}\\]`;
}

export function stripDelimiters(text: string): { latex: string; mode: FormulaMode | 'raw' } {
  const t = text.trim();
  const pairs: Array<[string, string, FormulaMode]> = [
    ['$$', '$$', 'display'],
    ['\\[', '\\]', 'display'],
    ['\\(', '\\)', 'inline'],
    ['$', '$', 'inline'],
  ];
  for (const [open, close, mode] of pairs) {
    if (t.length >= open.length + close.length && t.startsWith(open) && t.endsWith(close)) {
      return { latex: t.slice(open.length, t.length - close.length).trim(), mode };
    }
  }
  return { latex: t, mode: 'raw' };
}
```

- [ ] **Step 4: Test ausführen (muss bestehen)**

Run: `npx vitest run src/latex-editor/formula/wrap.test.ts`
Expected: PASS (7 Tests).

- [ ] **Step 5: Commit**

```bash
git add src/latex-editor/formula/wrap.ts src/latex-editor/formula/wrap.test.ts
git commit -m "feat: Formel-Wrapping und Delimiter-Erkennung (Round-Trip)"
```

---

### Task 5: Baustein-Palette (`palette.ts`)

**Files:**
- Create: `src/latex-editor/palette.ts`
- Test: `src/latex-editor/palette.test.ts`

**Interfaces:**
- Consumes: `Snippet` (snippets).
- Produces: `mountPalette(container: HTMLElement, snippets: Snippet[], onInsert: (code: string) => void): void` — rendert je Snippet einen `.lx-palette__item[data-id]`-Button; Klick ruft `onInsert(snippet.code)` (entkoppelt von CodeMirror → testbar).

- [ ] **Step 1: Failing test** (`src/latex-editor/palette.test.ts`)

```ts
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mountPalette } from './palette';
import { LATEX_SNIPPETS } from './snippets';

describe('mountPalette', () => {
  let container: HTMLElement;
  beforeEach(() => {
    document.body.innerHTML = '<div id="p"></div>';
    container = document.querySelector('#p')!;
  });

  it('renders one button per snippet', () => {
    mountPalette(container, LATEX_SNIPPETS, () => {});
    expect(container.querySelectorAll('.lx-palette__item')).toHaveLength(LATEX_SNIPPETS.length);
  });

  it('calls onInsert with the clicked snippet code', () => {
    const onInsert = vi.fn();
    mountPalette(container, LATEX_SNIPPETS, onInsert);
    container.querySelector<HTMLButtonElement>('[data-id="equation"]')!.click();
    const eq = LATEX_SNIPPETS.find((s) => s.id === 'equation')!;
    expect(onInsert).toHaveBeenCalledWith(eq.code);
  });
});
```

- [ ] **Step 2: Test ausführen (muss fehlschlagen)**

Run: `npx vitest run src/latex-editor/palette.test.ts`
Expected: FAIL (`Failed to resolve import './palette'`).

- [ ] **Step 3: `palette.ts` implementieren**

```ts
import type { Snippet } from './snippets';

export function mountPalette(
  container: HTMLElement,
  snippets: Snippet[],
  onInsert: (code: string) => void,
): void {
  container.textContent = '';
  const title = document.createElement('h2');
  title.className = 'lx-panel__title';
  title.textContent = 'Bausteine';
  container.append(title);

  for (const snippet of snippets) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'lx-palette__item';
    btn.dataset.id = snippet.id;
    btn.textContent = snippet.label;
    btn.addEventListener('click', () => onInsert(snippet.code));
    container.append(btn);
  }
}
```

- [ ] **Step 4: Test ausführen (muss bestehen)**

Run: `npx vitest run src/latex-editor/palette.test.ts`
Expected: PASS (2 Tests).

- [ ] **Step 5: Commit**

```bash
git add src/latex-editor/palette.ts src/latex-editor/palette.test.ts
git commit -m "feat: LaTeX-Baustein-Palette"
```

---

### Task 6: CodeMirror-Wrapper (`editor.ts`)

**Files:**
- Create: `src/latex-editor/editor.ts`
- Test: `src/latex-editor/editor.test.ts`

**Interfaces:**
- Consumes: `codemirror`, `@codemirror/state`, `@codemirror/language`, `@codemirror/legacy-modes` (stex). Benötigt den `ResizeObserver`-Shim aus Task 1.
- Produces: `interface CodeEditor { getSource(): string; setSource(text: string): void; insertAtCursor(text: string): void; replaceSelection(text: string): void; getSelection(): string; focus(): void; destroy(): void }`; `createEditor(parent: HTMLElement, initial: string, onChange: (source: string) => void): CodeEditor`.

- [ ] **Step 1: Failing test** (`src/latex-editor/editor.test.ts`)

```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { createEditor } from './editor';

describe('createEditor', () => {
  let host: HTMLElement;
  beforeEach(() => {
    document.body.innerHTML = '<div id="host"></div>';
    host = document.querySelector('#host')!;
  });

  it('exposes the initial source', () => {
    const ed = createEditor(host, '\\documentclass{article}', () => {});
    expect(ed.getSource()).toBe('\\documentclass{article}');
    ed.destroy();
  });

  it('inserts text at the cursor and notifies onChange', () => {
    let changed = '';
    const ed = createEditor(host, 'ab', (s) => {
      changed = s;
    });
    ed.insertAtCursor('X');
    expect(ed.getSource()).toContain('X');
    expect(changed).toBe(ed.getSource());
    ed.destroy();
  });

  it('replaces the whole source via setSource', () => {
    const ed = createEditor(host, 'old', () => {});
    ed.setSource('new');
    expect(ed.getSource()).toBe('new');
    ed.destroy();
  });
});
```

- [ ] **Step 2: Test ausführen (muss fehlschlagen)**

Run: `npx vitest run src/latex-editor/editor.test.ts`
Expected: FAIL (`Failed to resolve import './editor'`).

- [ ] **Step 3: `editor.ts` implementieren**

```ts
import { EditorView, basicSetup } from 'codemirror';
import { EditorState } from '@codemirror/state';
import { StreamLanguage } from '@codemirror/language';
import { stex } from '@codemirror/legacy-modes/mode/stex';

export interface CodeEditor {
  getSource(): string;
  setSource(text: string): void;
  insertAtCursor(text: string): void;
  replaceSelection(text: string): void;
  getSelection(): string;
  focus(): void;
  destroy(): void;
}

export function createEditor(
  parent: HTMLElement,
  initial: string,
  onChange: (source: string) => void,
): CodeEditor {
  const view = new EditorView({
    parent,
    state: EditorState.create({
      doc: initial,
      extensions: [
        basicSetup,
        StreamLanguage.define(stex),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) onChange(view.state.doc.toString());
        }),
      ],
    }),
  });

  return {
    getSource: () => view.state.doc.toString(),
    setSource: (text) =>
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } }),
    insertAtCursor: (text) => view.dispatch(view.state.replaceSelection(text)),
    replaceSelection: (text) => view.dispatch(view.state.replaceSelection(text)),
    getSelection: () => {
      const range = view.state.selection.main;
      return view.state.sliceDoc(range.from, range.to);
    },
    focus: () => view.focus(),
    destroy: () => view.destroy(),
  };
}
```

- [ ] **Step 4: Test ausführen (muss bestehen)**

Run: `npx vitest run src/latex-editor/editor.test.ts`
Expected: PASS (3 Tests).

> **Risiko/Eskalation:** Falls CodeMirror in happy-dom trotz `ResizeObserver`-Shim NICHT konstruiert (Fehler beim `new EditorView`), melde BLOCKED mit der genauen Fehlermeldung. Mögliche Abhilfen, die der Controller veranlasst: weitere Shims in `test/setup.ts` (z. B. `Range.prototype.getClientRects`/`getBoundingClientRect` als No-op) ODER die drei Konstruktions-Tests durch reine Verifikation über `npm run build` ersetzen (die Wrapper-Logik bleibt dann nur build-/lauf-verifiziert). Improvisiere keine andere Editor-Architektur.

- [ ] **Step 5: Typecheck + Commit**

Run: `npm run typecheck` → sauber.
```bash
git add src/latex-editor/editor.ts src/latex-editor/editor.test.ts
git commit -m "feat: CodeMirror-6-Wrapper mit LaTeX-Highlighting"
```

---

### Task 7: MathLive-Setup + Formel-Modal (`formula/mathfield.ts`, `formula/formulaModal.ts`)

**Files:**
- Create: `src/latex-editor/formula/mathfield.ts`
- Create: `src/latex-editor/formula/formulaModal.ts`
- Test: `src/latex-editor/formula/formulaModal.test.ts`

**Interfaces:**
- Consumes: `wrapFormula`, `FormulaMode` (wrap); `mathlive` (nur in `mathfield.ts`).
- Produces:
  - `mathfield.ts`: `createMathField(initial: string): HTMLElement & { value: string }` (erzeugt ein MathLive-`<math-field>`; **nur** per dynamischem Import genutzt, nie im Test konstruiert).
  - `formulaModal.ts`: `interface FormulaModalOptions { initialLatex?: string; mode?: FormulaMode; onConfirm: (wrapped: string) => void; onCancel?: () => void; fieldFactory: (initial: string) => HTMLElement & { value: string } }`; `openFormulaModal(host: HTMLElement, opts: FormulaModalOptions): void`. `fieldFactory` ist **erforderlich** (keine statische MathLive-Abhängigkeit im Modal → testbar mit Stub).

- [ ] **Step 1: Failing test** (`src/latex-editor/formula/formulaModal.test.ts`)

```ts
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
```

- [ ] **Step 2: Test ausführen (muss fehlschlagen)**

Run: `npx vitest run src/latex-editor/formula/formulaModal.test.ts`
Expected: FAIL (`Failed to resolve import './formulaModal'`).

- [ ] **Step 3: `formulaModal.ts` implementieren**

```ts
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
```

- [ ] **Step 4: `mathfield.ts` implementieren** (dünner MathLive-Wrapper, wird nur dynamisch importiert)

```ts
import { MathfieldElement } from 'mathlive';

export function createMathField(initial: string): HTMLElement & { value: string } {
  const mf = new MathfieldElement();
  mf.value = initial;
  return mf as unknown as HTMLElement & { value: string };
}
```

- [ ] **Step 5: Test ausführen (muss bestehen)**

Run: `npx vitest run src/latex-editor/formula/formulaModal.test.ts`
Expected: PASS (3 Tests).

> Hinweis: `formulaModal.ts` importiert MathLive bewusst NICHT (`fieldFactory` ist Pflicht), damit der Test happy-dom-sicher bleibt. `mathfield.ts` wird ausschließlich per dynamischem `import()` in Task 8 geladen.

- [ ] **Step 6: Typecheck + Commit**

Run: `npm run typecheck` → sauber.
```bash
git add src/latex-editor/formula/mathfield.ts src/latex-editor/formula/formulaModal.ts src/latex-editor/formula/formulaModal.test.ts
git commit -m "feat: grafischer Formel-Editor (Modal + MathLive-Setup, lazy)"
```

---

### Task 8: Verdrahtung, Export, Layout, Entry (`latexEditor.ts`, `export.ts`, CSS, `main.ts`)

**Files:**
- Create: `src/latex-editor/export.ts`, `src/latex-editor/latexEditor.ts`, `src/latex-editor/latexEditor.css`
- Modify: `src/latex-editor/main.ts`
- Test: `src/latex-editor/export.test.ts`, `src/latex-editor/latexEditor.test.ts`

**Interfaces:**
- Consumes: `EditorRenderer` (shared/editorPage); `loadSource` (model); `createEditor`/`CodeEditor` (editor); `mountPalette` (palette); `LATEX_SNIPPETS` (snippets); `openFormulaModal` (formulaModal); `stripDelimiters` (wrap); `createMathField` (mathfield, **dynamischer Import**).
- Produces: `downloadTex(source: string, filename: string): void` (export.ts); `renderLatexEditor: EditorRenderer` (latexEditor.ts).

- [ ] **Step 1: Failing test für `downloadTex`** (`src/latex-editor/export.test.ts`)

```ts
import { describe, it, expect, vi } from 'vitest';
import { downloadTex } from './export';

describe('downloadTex', () => {
  it('builds a .tex blob with the source and triggers a download', async () => {
    let captured: Blob | null = null;
    const create = vi.spyOn(URL, 'createObjectURL').mockImplementation((b) => {
      captured = b as Blob;
      return 'blob:x';
    });
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    downloadTex('\\documentclass{article}', 'doc.tex');

    expect(captured).toBeTruthy();
    expect(await captured!.text()).toBe('\\documentclass{article}');
    expect(click).toHaveBeenCalled();

    create.mockRestore();
    revoke.mockRestore();
    click.mockRestore();
  });
});
```

- [ ] **Step 2: Test ausführen (muss fehlschlagen)**

Run: `npx vitest run src/latex-editor/export.test.ts`
Expected: FAIL (`Failed to resolve import './export'`).

- [ ] **Step 3: `export.ts` implementieren**

```ts
export function downloadTex(source: string, filename: string): void {
  const blob = new Blob([source], { type: 'text/x-tex' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
```

- [ ] **Step 4: Test ausführen (muss bestehen)**

Run: `npx vitest run src/latex-editor/export.test.ts`
Expected: PASS (1 Test).

- [ ] **Step 5: Failing integration test** (`src/latex-editor/latexEditor.test.ts`)

```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { renderLatexEditor } from './latexEditor';
import type { ProjectRecord } from '../shared/types';

function ctx(data: unknown) {
  const root = document.querySelector<HTMLElement>('#app')!;
  const record: ProjectRecord = { id: 'p1', type: 'latex', schemaVersion: 1, data };
  return {
    root,
    id: 'p1',
    record,
    meta: { id: 'p1', type: 'latex' as const, name: 'Doc', createdAt: 0, updatedAt: 0 },
    autosaver: { schedule: () => {}, flush: async () => {} },
  };
}

describe('renderLatexEditor', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="app"></div>';
  });

  it('mounts palette, a CodeMirror editor and the toolbar', () => {
    renderLatexEditor(ctx({ docVersion: 1, source: '\\section{Hallo}' }));
    expect(document.querySelectorAll('.lx-palette .lx-palette__item').length).toBe(12);
    expect(document.querySelector('.lx-editor .cm-editor')).toBeTruthy();
    expect(document.querySelector('.lx-formula')).toBeTruthy();
    expect(document.querySelector('.lx-export')).toBeTruthy();
    expect(document.querySelector('.lx-import-input')).toBeTruthy();
  });

  it('does not throw and keeps the editor when a palette button is clicked', () => {
    renderLatexEditor(ctx(null));
    document.querySelector<HTMLButtonElement>('.lx-palette [data-id="equation"]')!.click();
    expect(document.querySelector('.lx-editor .cm-editor')).toBeTruthy();
  });
});
```

- [ ] **Step 6: Test ausführen (muss fehlschlagen)**

Run: `npx vitest run src/latex-editor/latexEditor.test.ts`
Expected: FAIL (`Failed to resolve import './latexEditor'`).

- [ ] **Step 7: `latexEditor.ts` implementieren**

```ts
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
    const { latex, mode } = stripDelimiters(selection);
    void import('./formula/mathfield').then(({ createMathField }) => {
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
    });
  });

  const filename = `${(meta?.name ?? 'dokument').replace(/[^\w.-]+/g, '_')}.tex`;
  root.querySelector<HTMLButtonElement>('.lx-export')!.addEventListener('click', () => {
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
```

- [ ] **Step 8: Test ausführen (muss bestehen)**

Run: `npx vitest run src/latex-editor/latexEditor.test.ts`
Expected: PASS (2 Tests).

> Falls die CodeMirror-Konstruktion auch hier in happy-dom scheitert, gilt dieselbe Eskalation wie in Task 6 (zusätzliche Shims ODER Struktur-Assertions ohne `.cm-editor`-Prüfung, dann Verifikation per Build/Lauf).

- [ ] **Step 9: `latexEditor.css` anlegen**

```css
.lx {
  display: grid;
  grid-template-columns: 220px 1fr;
  gap: 1px;
  height: calc(100vh - 56px);
  background: var(--color-border);
}

.lx-panel {
  background: var(--color-surface);
  padding: var(--space);
  overflow-y: auto;
}

.lx-panel__title {
  margin: 0 0 var(--space);
  font-size: 1rem;
}

.lx-palette__item {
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

.lx-main {
  display: flex;
  flex-direction: column;
  background: var(--color-bg);
  min-height: 0;
}

.lx-toolbar {
  display: flex;
  gap: var(--space);
  align-items: center;
  padding: var(--space);
  border-bottom: 1px solid var(--color-border);
}

.lx-formula,
.lx-export,
.lx-import-label {
  padding: 8px 14px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  background: var(--color-bg);
  color: var(--color-text);
  cursor: pointer;
}

.lx-formula {
  background: var(--color-accent);
  color: var(--color-accent-contrast);
  border-color: transparent;
}

.lx-editor {
  flex: 1;
  min-height: 0;
  overflow: auto;
}

.lx-editor .cm-editor {
  height: 100%;
}

.lx-modal {
  position: fixed;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.4);
  z-index: 10;
}

.lx-modal__panel {
  background: var(--color-bg);
  color: var(--color-text);
  border-radius: var(--radius);
  padding: calc(var(--space) * 2);
  min-width: 320px;
  display: flex;
  flex-direction: column;
  gap: var(--space);
}

.lx-modal__field {
  width: 100%;
  font-size: 1.2rem;
}

.lx-modal__actions {
  display: flex;
  gap: var(--space);
  justify-content: flex-end;
}

.lx-modal__actions button {
  padding: 8px 14px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  cursor: pointer;
}

.lx-modal__actions [data-action='confirm'] {
  background: var(--color-accent);
  color: var(--color-accent-contrast);
  border-color: transparent;
}
```

- [ ] **Step 10: Entry umstellen** (`src/latex-editor/main.ts`)

```ts
import '../shared/styles/tokens.css';
import '../shared/styles/base.css';
import './latexEditor.css';
import { bootEditorPage } from '../shared/editorPage';
import { renderLatexEditor } from './latexEditor';

void bootEditorPage('latex', renderLatexEditor);
```

- [ ] **Step 11: Volle Suite, Typecheck, Build**

Run: `npm run typecheck && npx vitest run && npm run build`
Expected: typecheck sauber; alle Tests PASS; Build erzeugt `dist/latex-editor/index.html`. (MathLive landet wegen des dynamischen Imports in einem separaten Chunk.)

> **Manuelle Verifikation (nach Merge, nicht Teil der Tests):** `npm run dev`, `/latex-editor/?project=…` öffnen, prüfen dass (a) der CodeMirror-Editor mit Highlighting erscheint, (b) Palette-Klicks einfügen, (c) der „Formel"-Button das MathLive-Modal öffnet und die Formel korrekt rendert (MathLive-Fonts laden — falls 404, `MathfieldElement.fontsDirectory` in `mathfield.ts` konfigurieren), (d) Bestätigen den LaTeX-Code an der Cursorposition einsetzt, (e) Export eine `.tex`-Datei herunterlädt.

- [ ] **Step 12: Commit**

```bash
git add src/latex-editor/export.ts src/latex-editor/export.test.ts src/latex-editor/latexEditor.ts src/latex-editor/latexEditor.test.ts src/latex-editor/latexEditor.css src/latex-editor/main.ts
git commit -m "feat: LaTeX-Editor verdrahten (Layout, Formel-Button, Export/Import, Entry)"
```

---

## Self-Review

**1. Spec-Abdeckung** (gegen `docs/superpowers/specs/2026-06-23-latex-editor-design.md`):

| Spec-Abschnitt | Task |
|---|---|
| A — Datenmodell (`LatexDoc`, `loadSource`) | Task 2 |
| B — Modulstruktur (model/snippets/wrap/editor/palette/mathfield/formulaModal/latexEditor) | Tasks 2–8 |
| C — Grafischer Formel-Editor (MathLive, inline/display, selektions-basierter Round-Trip) | Task 7 (Modal + Wrapping), Task 8 (Verdrahtung mit `stripDelimiters` + `replaceSelection`) |
| D — Code-Bereich (CodeMirror 6, stex-Highlighting) + Palette (voller Satz) | Task 6, Task 3/5 |
| E — Boot, Export (`.tex`), Import (`.tex`) | Task 8 |
| F — Fehlerbehandlung (ungültiges/leeres data → Default; alter String; Import-Fehler) | Task 2 (`loadSource`), Task 8 (Import try/catch) |
| G — Tests (Kernlogik voll; CM/MathLive entkoppelt) | Tasks 2–8 |
| Neue Abhängigkeiten + nur auf /latex-editor/ | Task 1 (deps), Task 8 (lazy MathLive-Chunk) |

Hinweis MathLive-Degradation (Spec F „MathLive lädt nicht → Code-Editor bleibt nutzbar"): Durch den **dynamischen Import** in Task 8 lädt MathLive erst beim Klick auf „Formel"; schlägt der Import fehl, bleibt der restliche Editor funktionsfähig (der `.then`-Callback läuft schlicht nicht). Das erfüllt die Degradations-Anforderung strukturell.

**2. Placeholder-Scan:** Keine „TBD"/„TODO"/„später"; jeder Code-Schritt enthält vollständigen Code. Die zwei Risiko-/Eskalations-Hinweise (CodeMirror in happy-dom; MathLive-Fonts) sind explizite, umsetzbare Anweisungen, keine offenen Platzhalter.

**3. Typ-Konsistenz:** Über Tasks hinweg geprüft — `LatexDoc`/`emptyDoc`/`isLatexDoc`/`loadSource`; `Snippet`/`LATEX_SNIPPETS`; `FormulaMode`/`wrapFormula`/`stripDelimiters`; `CodeEditor`/`createEditor` (`getSource`/`setSource`/`insertAtCursor`/`replaceSelection`/`getSelection`/`focus`/`destroy`); `mountPalette(container, snippets, onInsert)`; `FormulaModalOptions`/`openFormulaModal`/`fieldFactory`; `createMathField`; `downloadTex`; `renderLatexEditor`. CSS-Klassen konsistent: `.lx`, `.lx-palette`, `.lx-palette__item`, `.lx-panel__title`, `.lx-main`, `.lx-toolbar`, `.lx-formula`, `.lx-export`, `.lx-import-input`, `.lx-editor`, `.lx-modal`, `.lx-modal__field`, `[data-prop="mode"]`, `[data-action="confirm"]`/`"cancel"`, `[data-id]`.
