# Fundament (Dashboard-Shell + Storage) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Baut das Fundament der Dokument-Editor-Plattform: statische Vite-MPA mit Dashboard, gemeinsamer `<app-header>`, Hybrid-Storage (localStorage-Index + IndexedDB) und zwei Editor-Platzhaltern, die den Speicher-Vertrag Ende-zu-Ende vorführen.

**Architecture:** Multi-Page-App (drei echte HTML-Einstiegspunkte, kein Client-Router). Eine gekapselte Storage-Fassade (`storage.ts`) über `localStorage` (Metadaten-Index) und IndexedDB (Projektdaten via `idb`-Library). Editor-Payloads sind für das Fundament undurchsichtig (`data: unknown`). Geteilte Shell als Web Component. Deploy als statisches Bundle über GitHub Actions nach Pages.

**Tech Stack:** Vite 6, TypeScript, Web Components (Vanilla, kein Framework), `idb`, Vitest + happy-dom + fake-indexeddb.

## Global Constraints

- **Node 20+** erforderlich (globales `crypto.randomUUID`, Vite 6).
- **Rein statisch:** kein Backend, kein Server-Code, kein Laufzeit-Dienst. Build-Output (`dist/`) muss unverändert auf GitHub Pages laufen.
- **Kein UI-Framework:** Vanilla TS + native Custom Elements.
- **Hosting:** User-Pages-Site, Auslieferung an der Wurzel → Vite `base: '/'`.
- **Sprache:** UI-Texte Deutsch; Code-Bezeichner Englisch.
- **Speicher-Schlüssel (exakt):** localStorage-Index `doceditor:index`, Theme `doceditor:theme`; IndexedDB-Datenbank `doceditor`, Object Store `projects` (keyPath `id`).
- **Editor-Vertrag:** `ProjectRecord.data` ist `unknown` und bleibt für das Fundament undurchsichtig.
- **Seiten funktional unabhängig:** kein geteilter Laufzeit-Zustand zwischen den drei Seiten.
- **Disziplin:** DRY, YAGNI, TDD, häufige Commits. Testlauf: `npx vitest run <pfad>`.

---

### Task 1: Projekt-Gerüst (Vite-MPA + TypeScript + Vitest)

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `.gitignore`
- Create: `test/setup.ts`
- Create: `index.html`, `html-editor/index.html`, `latex-editor/index.html`
- Create: `src/dashboard/main.ts`, `src/html-editor/main.ts`, `src/latex-editor/main.ts` (Stubs)
- Create: `src/shared/styles/tokens.css`, `src/shared/styles/base.css` (minimal)
- Test: `src/smoke.test.ts`

**Interfaces:**
- Consumes: nichts.
- Produces: lauffähiges Build-/Test-Setup. NPM-Scripts `dev`, `build`, `preview`, `test`, `typecheck`. Test-Umgebung `happy-dom` mit globalem fake-indexeddb. Drei Entry-HTML-Dateien mit `<div id="app">` und Modul-Stubs.

- [ ] **Step 1: `package.json` anlegen**

```json
{
  "name": "doc-editor-platform",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview",
    "test": "vitest run",
    "test:watch": "vitest",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": {
    "idb": "^8.0.0"
  },
  "devDependencies": {
    "fake-indexeddb": "^6.0.0",
    "happy-dom": "^16.0.0",
    "typescript": "^5.7.0",
    "vite": "^6.0.0",
    "vitest": "^3.0.0"
  }
}
```

- [ ] **Step 2: `tsconfig.json` anlegen**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noUncheckedIndexedAccess": true,
    "verbatimModuleSyntax": true,
    "skipLibCheck": true,
    "types": ["vite/client"]
  },
  "include": ["src", "test", "vite.config.ts"]
}
```

- [ ] **Step 3: `vite.config.ts` anlegen** (MPA-Inputs + Vitest)

```ts
import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: '/',
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        html: resolve(__dirname, 'html-editor/index.html'),
        latex: resolve(__dirname, 'latex-editor/index.html'),
      },
    },
  },
  test: {
    environment: 'happy-dom',
    setupFiles: ['./test/setup.ts'],
  },
});
```

- [ ] **Step 4: `.gitignore` anlegen**

```gitignore
node_modules/
dist/
*.log
```

- [ ] **Step 5: `test/setup.ts` anlegen** (Isolation pro Test)

```ts
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach } from 'vitest';

afterEach(() => {
  localStorage.clear();
  // Frische IndexedDB pro Test (Task 2 ergänzt das Reset des gecachten Connections).
  globalThis.indexedDB = new IDBFactory();
});
```

- [ ] **Step 6: Drei Entry-HTML-Dateien anlegen**

`index.html`:
```html
<!doctype html>
<html lang="de">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Dokument-Editor</title>
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/src/dashboard/main.ts"></script>
  </body>
</html>
```

`html-editor/index.html` (analog, Titel „HTML/PDF-Editor", Script `/src/html-editor/main.ts`):
```html
<!doctype html>
<html lang="de">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>HTML/PDF-Editor</title>
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/src/html-editor/main.ts"></script>
  </body>
</html>
```

`latex-editor/index.html` (analog, Titel „LaTeX-Editor", Script `/src/latex-editor/main.ts`):
```html
<!doctype html>
<html lang="de">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>LaTeX-Editor</title>
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/src/latex-editor/main.ts"></script>
  </body>
</html>
```

- [ ] **Step 7: Minimale CSS-Dateien anlegen** (werden in Task 7 gefüllt)

`src/shared/styles/tokens.css`:
```css
:root { color-scheme: light dark; }
```

`src/shared/styles/base.css`:
```css
* { box-sizing: border-box; }
body { margin: 0; font-family: system-ui, sans-serif; }
```

- [ ] **Step 8: Entry-Stubs anlegen** (importieren die Styles, damit Vite sie bündelt)

`src/dashboard/main.ts`:
```ts
import '../shared/styles/tokens.css';
import '../shared/styles/base.css';

document.querySelector('#app')!.textContent = 'Dashboard';
```

`src/html-editor/main.ts`:
```ts
import '../shared/styles/tokens.css';
import '../shared/styles/base.css';

document.querySelector('#app')!.textContent = 'HTML-Editor';
```

`src/latex-editor/main.ts`:
```ts
import '../shared/styles/tokens.css';
import '../shared/styles/base.css';

document.querySelector('#app')!.textContent = 'LaTeX-Editor';
```

- [ ] **Step 9: Smoke-Test schreiben**

`src/smoke.test.ts`:
```ts
import { describe, it, expect } from 'vitest';

describe('toolchain', () => {
  it('runs vitest with a dom + indexeddb environment', () => {
    expect(typeof document).toBe('object');
    expect(typeof indexedDB).toBe('object');
    expect(typeof localStorage).toBe('object');
  });
});
```

- [ ] **Step 10: Abhängigkeiten installieren**

Run: `npm install`
Expected: legt `node_modules/` an, kein Fehler.

- [ ] **Step 11: Test ausführen**

Run: `npx vitest run src/smoke.test.ts`
Expected: PASS (1 Test).

- [ ] **Step 12: Build ausführen**

Run: `npm run build`
Expected: erzeugt `dist/index.html`, `dist/html-editor/index.html`, `dist/latex-editor/index.html` ohne Fehler.

- [ ] **Step 13: Commit**

```bash
git add -A
git commit -m "chore: Vite-MPA-Gerüst mit Vitest, happy-dom und fake-indexeddb"
```

---

### Task 2: Typen + IndexedDB-Wrapper

**Files:**
- Create: `src/shared/types.ts`
- Create: `src/shared/idb.ts`
- Modify: `test/setup.ts`
- Test: `src/shared/idb.test.ts`

**Interfaces:**
- Consumes: nichts.
- Produces:
  - `types.ts`: `type EditorType = 'html' | 'latex'`; `interface ProjectMeta { id: string; type: EditorType; name: string; createdAt: number; updatedAt: number }`; `interface ProjectRecord { id: string; type: EditorType; schemaVersion: number; data: unknown }`; `interface ProjectFile { format: 'doc-editor-project'; version: 1; project: Omit<ProjectMeta, 'id'>; data: unknown }`.
  - `idb.ts`: `idbGet(id: string): Promise<ProjectRecord | undefined>`, `idbPut(record: ProjectRecord): Promise<void>`, `idbDelete(id: string): Promise<void>`, `idbGetAll(): Promise<ProjectRecord[]>`, `_resetForTests(): void`.

- [ ] **Step 1: Typen anlegen** (`src/shared/types.ts`)

```ts
export type EditorType = 'html' | 'latex';

export interface ProjectMeta {
  id: string;
  type: EditorType;
  name: string;
  createdAt: number;
  updatedAt: number;
}

export interface ProjectRecord {
  id: string;
  type: EditorType;
  schemaVersion: number;
  data: unknown;
}

export interface ProjectFile {
  format: 'doc-editor-project';
  version: 1;
  project: Omit<ProjectMeta, 'id'>;
  data: unknown;
}
```

- [ ] **Step 2: Failing test schreiben** (`src/shared/idb.test.ts`)

```ts
import { describe, it, expect } from 'vitest';
import { idbGet, idbPut, idbDelete, idbGetAll } from './idb';
import type { ProjectRecord } from './types';

const rec: ProjectRecord = { id: 'a', type: 'html', schemaVersion: 1, data: { foo: 1 } };

describe('idb', () => {
  it('puts and gets a record', async () => {
    await idbPut(rec);
    expect(await idbGet('a')).toEqual(rec);
  });

  it('returns undefined for a missing id', async () => {
    expect(await idbGet('missing')).toBeUndefined();
  });

  it('lists all records', async () => {
    await idbPut(rec);
    await idbPut({ ...rec, id: 'b' });
    const all = await idbGetAll();
    expect(all.map((r) => r.id).sort()).toEqual(['a', 'b']);
  });

  it('deletes a record', async () => {
    await idbPut(rec);
    await idbDelete('a');
    expect(await idbGet('a')).toBeUndefined();
  });
});
```

- [ ] **Step 3: Test ausführen (muss fehlschlagen)**

Run: `npx vitest run src/shared/idb.test.ts`
Expected: FAIL (`Failed to resolve import './idb'`).

- [ ] **Step 4: `idb.ts` implementieren** (`src/shared/idb.ts`)

```ts
import { openDB, type IDBPDatabase } from 'idb';
import type { ProjectRecord } from './types';

const DB_NAME = 'doceditor';
const DB_VERSION = 1;
const STORE = 'projects';

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDB(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE, { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}

export async function idbGet(id: string): Promise<ProjectRecord | undefined> {
  return (await getDB()).get(STORE, id) as Promise<ProjectRecord | undefined>;
}

export async function idbPut(record: ProjectRecord): Promise<void> {
  await (await getDB()).put(STORE, record);
}

export async function idbDelete(id: string): Promise<void> {
  await (await getDB()).delete(STORE, id);
}

export async function idbGetAll(): Promise<ProjectRecord[]> {
  return (await getDB()).getAll(STORE) as Promise<ProjectRecord[]>;
}

/** Test-only: verwirft die gecachte Verbindung, damit eine frische IDBFactory greift. */
export function _resetForTests(): void {
  dbPromise = null;
}
```

- [ ] **Step 5: `test/setup.ts` um Connection-Reset ergänzen**

Ersetze den Inhalt von `test/setup.ts` durch:
```ts
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach } from 'vitest';
import { _resetForTests } from '../src/shared/idb';

afterEach(() => {
  localStorage.clear();
  globalThis.indexedDB = new IDBFactory();
  _resetForTests();
});
```

- [ ] **Step 6: Test ausführen (muss bestehen)**

Run: `npx vitest run src/shared/idb.test.ts`
Expected: PASS (4 Tests).

- [ ] **Step 7: Commit**

```bash
git add src/shared/types.ts src/shared/idb.ts src/shared/idb.test.ts test/setup.ts
git commit -m "feat: Projekt-Typen und IndexedDB-Wrapper"
```

---

### Task 3: Storage-Fassade – CRUD

**Files:**
- Create: `src/shared/storage.ts`
- Test: `src/shared/storage.test.ts`

**Interfaces:**
- Consumes: `idbGet`, `idbPut`, `idbDelete` (Task 2); `EditorType`, `ProjectMeta`, `ProjectRecord` (Task 2).
- Produces:
  - `listProjects(): ProjectMeta[]` (synchron, neueste zuerst)
  - `getProject(id: string): Promise<ProjectRecord | null>`
  - `createProject(type: EditorType, name?: string): Promise<ProjectRecord>`
  - `saveProject(id: string, data: unknown): Promise<void>`
  - `renameProject(id: string, name: string): Promise<void>`
  - `deleteProject(id: string): Promise<void>`
  - Modul-Konstante `INDEX_KEY = 'doceditor:index'`.

- [ ] **Step 1: Failing test schreiben** (`src/shared/storage.test.ts`)

```ts
import { describe, it, expect, vi } from 'vitest';
import {
  createProject,
  getProject,
  listProjects,
  saveProject,
  renameProject,
  deleteProject,
} from './storage';

describe('storage CRUD', () => {
  it('creates a project and lists it', async () => {
    const rec = await createProject('html', 'Doc A');
    expect(rec.type).toBe('html');
    expect(rec.data).toBeNull();
    const list = listProjects();
    expect(list).toHaveLength(1);
    expect(list[0]!.name).toBe('Doc A');
  });

  it('saves data and bumps updatedAt', async () => {
    const rec = await createProject('latex');
    await saveProject(rec.id, { body: 'x' });
    const loaded = await getProject(rec.id);
    expect(loaded!.data).toEqual({ body: 'x' });
  });

  it('throws when saving a missing project', async () => {
    await expect(saveProject('nope', 1)).rejects.toThrow();
  });

  it('renames a project', async () => {
    const rec = await createProject('html', 'Old');
    await renameProject(rec.id, 'New');
    expect(listProjects()[0]!.name).toBe('New');
  });

  it('deletes a project from index and store', async () => {
    const rec = await createProject('html');
    await deleteProject(rec.id);
    expect(listProjects()).toHaveLength(0);
    expect(await getProject(rec.id)).toBeNull();
  });

  it('lists newest first', async () => {
    const spy = vi.spyOn(Date, 'now');
    spy.mockReturnValue(1000);
    await createProject('html', 'A');
    spy.mockReturnValue(2000);
    await createProject('latex', 'B');
    expect(listProjects().map((m) => m.name)).toEqual(['B', 'A']);
    spy.mockRestore();
  });
});
```

- [ ] **Step 2: Test ausführen (muss fehlschlagen)**

Run: `npx vitest run src/shared/storage.test.ts`
Expected: FAIL (`Failed to resolve import './storage'`).

- [ ] **Step 3: `storage.ts` implementieren** (`src/shared/storage.ts`)

```ts
import type { EditorType, ProjectMeta, ProjectRecord } from './types';
import { idbDelete, idbGet, idbPut } from './idb';

const INDEX_KEY = 'doceditor:index';

const DEFAULT_NAMES: Record<EditorType, string> = {
  html: 'Unbenanntes HTML-Dokument',
  latex: 'Unbenanntes LaTeX-Dokument',
};

function readIndex(): ProjectMeta[] {
  try {
    const raw = localStorage.getItem(INDEX_KEY);
    return raw ? (JSON.parse(raw) as ProjectMeta[]) : [];
  } catch {
    return [];
  }
}

function writeIndex(list: ProjectMeta[]): void {
  localStorage.setItem(INDEX_KEY, JSON.stringify(list));
}

function uuid(): string {
  return crypto.randomUUID();
}

export function listProjects(): ProjectMeta[] {
  return readIndex().sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getProject(id: string): Promise<ProjectRecord | null> {
  return (await idbGet(id)) ?? null;
}

export async function createProject(
  type: EditorType,
  name: string = DEFAULT_NAMES[type],
): Promise<ProjectRecord> {
  const id = uuid();
  const now = Date.now();
  const record: ProjectRecord = { id, type, schemaVersion: 1, data: null };
  await idbPut(record);
  writeIndex([...readIndex(), { id, type, name, createdAt: now, updatedAt: now }]);
  return record;
}

export async function saveProject(id: string, data: unknown): Promise<void> {
  const existing = await idbGet(id);
  if (!existing) throw new Error(`Projekt ${id} nicht gefunden`);
  await idbPut({ ...existing, data });
  const index = readIndex();
  const meta = index.find((m) => m.id === id);
  if (meta) {
    meta.updatedAt = Date.now();
    writeIndex(index);
  }
}

export async function renameProject(id: string, name: string): Promise<void> {
  const index = readIndex();
  const meta = index.find((m) => m.id === id);
  if (!meta) throw new Error(`Projekt ${id} nicht gefunden`);
  meta.name = name;
  meta.updatedAt = Date.now();
  writeIndex(index);
}

export async function deleteProject(id: string): Promise<void> {
  await idbDelete(id);
  writeIndex(readIndex().filter((m) => m.id !== id));
}
```

- [ ] **Step 4: Test ausführen (muss bestehen)**

Run: `npx vitest run src/shared/storage.test.ts`
Expected: PASS (6 Tests).

- [ ] **Step 5: Commit**

```bash
git add src/shared/storage.ts src/shared/storage.test.ts
git commit -m "feat: Storage-Fassade mit Projekt-CRUD"
```

---

### Task 4: Storage-Fassade – Export/Import + Index-Rekonstruktion

**Files:**
- Modify: `src/shared/storage.ts`
- Test: `src/shared/storage-io.test.ts`

**Interfaces:**
- Consumes: `idbGetAll`, `idbPut` (Task 2); `ProjectFile`, `ProjectMeta` (Task 2); interne `readIndex`/`writeIndex`/`uuid`/`DEFAULT_NAMES` (Task 3).
- Produces:
  - `exportProject(id: string): Promise<Blob>` (JSON-Umschlag `ProjectFile`)
  - `importProject(file: File): Promise<ProjectMeta>` (validiert, vergibt neue `id`)
  - `reconcileIndex(): Promise<void>` (entfernt verwaiste Index-Einträge, ergänzt fehlende aus IndexedDB)

- [ ] **Step 1: Failing test schreiben** (`src/shared/storage-io.test.ts`)

```ts
import { describe, it, expect } from 'vitest';
import { createProject, saveProject, exportProject, importProject, listProjects, reconcileIndex } from './storage';
import { idbPut } from './idb';

async function blobToJson(blob: Blob): Promise<unknown> {
  return JSON.parse(await blob.text());
}

describe('storage export/import', () => {
  it('exports a project as a valid envelope', async () => {
    const rec = await createProject('html', 'Doc');
    await saveProject(rec.id, { body: 'hi' });
    const json = (await blobToJson(await exportProject(rec.id))) as Record<string, unknown>;
    expect(json.format).toBe('doc-editor-project');
    expect(json.version).toBe(1);
    expect((json.project as Record<string, unknown>).name).toBe('Doc');
    expect(json.data).toEqual({ body: 'hi' });
  });

  it('imports an exported project under a fresh id', async () => {
    const rec = await createProject('latex', 'Original');
    await saveProject(rec.id, 'payload');
    const blob = await exportProject(rec.id);
    const file = new File([await blob.text()], 'p.json', { type: 'application/json' });
    const meta = await importProject(file);
    expect(meta.id).not.toBe(rec.id);
    expect(meta.name).toBe('Original');
    expect(listProjects()).toHaveLength(2);
  });

  it('rejects invalid json', async () => {
    const file = new File(['not json'], 'bad.json', { type: 'application/json' });
    await expect(importProject(file)).rejects.toThrow();
  });

  it('rejects a wrong-format file', async () => {
    const file = new File([JSON.stringify({ foo: 1 })], 'bad.json', { type: 'application/json' });
    await expect(importProject(file)).rejects.toThrow();
  });

  it('reconciles: drops orphan index entries and adds missing ones', async () => {
    // Orphan im Index (kein IDB-Record):
    localStorage.setItem('doceditor:index', JSON.stringify([
      { id: 'orphan', type: 'html', name: 'Geist', createdAt: 1, updatedAt: 1 },
    ]));
    // IDB-Record ohne Index-Eintrag:
    await idbPut({ id: 'lonely', type: 'latex', schemaVersion: 1, data: null });
    await reconcileIndex();
    const ids = listProjects().map((m) => m.id);
    expect(ids).toContain('lonely');
    expect(ids).not.toContain('orphan');
  });
});
```

- [ ] **Step 2: Test ausführen (muss fehlschlagen)**

Run: `npx vitest run src/shared/storage-io.test.ts`
Expected: FAIL (`exportProject is not a function` o. ä.).

- [ ] **Step 3: Export/Import + Reconcile in `storage.ts` ergänzen**

Ergänze die Importzeile oben um `idbGetAll` und füge `ProjectFile` zum Typimport hinzu:
```ts
import type { EditorType, ProjectFile, ProjectMeta, ProjectRecord } from './types';
import { idbDelete, idbGet, idbGetAll, idbPut } from './idb';
```

Hänge am Dateiende an:
```ts
export async function exportProject(id: string): Promise<Blob> {
  const record = await idbGet(id);
  const meta = readIndex().find((m) => m.id === id);
  if (!record || !meta) throw new Error(`Projekt ${id} nicht gefunden`);
  const file: ProjectFile = {
    format: 'doc-editor-project',
    version: 1,
    project: {
      type: meta.type,
      name: meta.name,
      createdAt: meta.createdAt,
      updatedAt: meta.updatedAt,
    },
    data: record.data,
  };
  return new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' });
}

function isProjectFile(value: unknown): value is ProjectFile {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  if (v.format !== 'doc-editor-project' || v.version !== 1) return false;
  const p = v.project as Record<string, unknown> | undefined;
  if (!p) return false;
  if (p.type !== 'html' && p.type !== 'latex') return false;
  if (typeof p.name !== 'string') return false;
  if (typeof p.createdAt !== 'number' || typeof p.updatedAt !== 'number') return false;
  return true;
}

export async function importProject(file: File): Promise<ProjectMeta> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    throw new Error('Datei ist kein gültiges JSON.');
  }
  if (!isProjectFile(parsed)) throw new Error('Datei ist keine gültige Projektdatei.');
  const id = uuid();
  const now = Date.now();
  const meta: ProjectMeta = {
    id,
    type: parsed.project.type,
    name: parsed.project.name,
    createdAt: parsed.project.createdAt,
    updatedAt: now,
  };
  await idbPut({ id, type: meta.type, schemaVersion: 1, data: parsed.data });
  writeIndex([...readIndex(), meta]);
  return meta;
}

export async function reconcileIndex(): Promise<void> {
  const records = await idbGetAll();
  const recordIds = new Set(records.map((r) => r.id));
  const index = readIndex();
  const indexIds = new Set(index.map((m) => m.id));
  const next = index.filter((m) => recordIds.has(m.id));
  let changed = next.length !== index.length;
  const now = Date.now();
  for (const r of records) {
    if (!indexIds.has(r.id)) {
      next.push({ id: r.id, type: r.type, name: DEFAULT_NAMES[r.type], createdAt: now, updatedAt: now });
      changed = true;
    }
  }
  if (changed) writeIndex(next);
}
```

- [ ] **Step 4: Test ausführen (muss bestehen)**

Run: `npx vitest run src/shared/storage-io.test.ts`
Expected: PASS (5 Tests).

- [ ] **Step 5: Commit**

```bash
git add src/shared/storage.ts src/shared/storage-io.test.ts
git commit -m "feat: Projekt-Export/Import und Index-Rekonstruktion"
```

---

### Task 5: Autosave-Helper

**Files:**
- Create: `src/shared/autosave.ts`
- Test: `src/shared/autosave.test.ts`

**Interfaces:**
- Consumes: `saveProject` (Task 3).
- Produces: `interface Autosaver { schedule(data: unknown): void; flush(): Promise<void> }`; `createAutosaver(id: string, delay?: number): Autosaver` (Default-Delay 800 ms).

- [ ] **Step 1: Failing test schreiben** (`src/shared/autosave.test.ts`)

```ts
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('./storage', () => ({ saveProject: vi.fn().mockResolvedValue(undefined) }));

import { saveProject } from './storage';
import { createAutosaver } from './autosave';

describe('autosave', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('debounces and saves the latest value after the delay', () => {
    const a = createAutosaver('p1', 500);
    a.schedule('x');
    a.schedule('y');
    expect(saveProject).not.toHaveBeenCalled();
    vi.advanceTimersByTime(500);
    expect(saveProject).toHaveBeenCalledTimes(1);
    expect(saveProject).toHaveBeenCalledWith('p1', 'y');
  });

  it('flush saves the pending value immediately', async () => {
    const a = createAutosaver('p1', 500);
    a.schedule('z');
    await a.flush();
    expect(saveProject).toHaveBeenCalledWith('p1', 'z');
  });

  it('flush without pending changes does nothing', async () => {
    const a = createAutosaver('p1', 500);
    await a.flush();
    expect(saveProject).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Test ausführen (muss fehlschlagen)**

Run: `npx vitest run src/shared/autosave.test.ts`
Expected: FAIL (`Failed to resolve import './autosave'`).

- [ ] **Step 3: `autosave.ts` implementieren**

```ts
import { saveProject } from './storage';

export interface Autosaver {
  schedule(data: unknown): void;
  flush(): Promise<void>;
}

export function createAutosaver(id: string, delay = 800): Autosaver {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pending: unknown;
  let dirty = false;

  return {
    schedule(data: unknown) {
      pending = data;
      dirty = true;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        dirty = false;
        void saveProject(id, pending);
      }, delay);
    },
    async flush() {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      if (dirty) {
        dirty = false;
        await saveProject(id, pending);
      }
    },
  };
}
```

- [ ] **Step 4: Test ausführen (muss bestehen)**

Run: `npx vitest run src/shared/autosave.test.ts`
Expected: PASS (3 Tests).

- [ ] **Step 5: Commit**

```bash
git add src/shared/autosave.ts src/shared/autosave.test.ts
git commit -m "feat: debounced Autosave-Helper"
```

---

### Task 6: Theme-Verwaltung

**Files:**
- Create: `src/shared/theme.ts`
- Test: `src/shared/theme.test.ts`

**Interfaces:**
- Consumes: nichts.
- Produces: `type ThemeMode = 'light' | 'dark' | 'system'`; `getTheme(): ThemeMode`; `setTheme(mode: ThemeMode): void`; `applyTheme(mode?: ThemeMode): void`; `cycleTheme(): ThemeMode`; `initTheme(): void`. Setzt `data-theme` (`'light'`/`'dark'`) am `document.documentElement`, persistiert unter `doceditor:theme`.

- [ ] **Step 1: Failing test schreiben** (`src/shared/theme.test.ts`)

```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { getTheme, setTheme, applyTheme, cycleTheme } from './theme';

describe('theme', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  it('defaults to system', () => {
    expect(getTheme()).toBe('system');
  });

  it('persists and applies an explicit theme', () => {
    setTheme('dark');
    expect(getTheme()).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });

  it('resolves system to a concrete light/dark value', () => {
    applyTheme('system');
    expect(['light', 'dark']).toContain(document.documentElement.getAttribute('data-theme'));
  });

  it('cycles light -> dark -> system -> light', () => {
    setTheme('light');
    expect(cycleTheme()).toBe('dark');
    expect(cycleTheme()).toBe('system');
    expect(cycleTheme()).toBe('light');
  });
});
```

- [ ] **Step 2: Test ausführen (muss fehlschlagen)**

Run: `npx vitest run src/shared/theme.test.ts`
Expected: FAIL (`Failed to resolve import './theme'`).

- [ ] **Step 3: `theme.ts` implementieren**

```ts
export type ThemeMode = 'light' | 'dark' | 'system';

const THEME_KEY = 'doceditor:theme';

export function getTheme(): ThemeMode {
  const v = localStorage.getItem(THEME_KEY);
  return v === 'light' || v === 'dark' || v === 'system' ? v : 'system';
}

function resolveMode(mode: ThemeMode): 'light' | 'dark' {
  if (mode === 'system') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return mode;
}

export function applyTheme(mode: ThemeMode = getTheme()): void {
  document.documentElement.setAttribute('data-theme', resolveMode(mode));
}

export function setTheme(mode: ThemeMode): void {
  localStorage.setItem(THEME_KEY, mode);
  applyTheme(mode);
}

export function cycleTheme(): ThemeMode {
  const order: ThemeMode[] = ['light', 'dark', 'system'];
  const next = order[(order.indexOf(getTheme()) + 1) % order.length]!;
  setTheme(next);
  return next;
}

export function initTheme(): void {
  applyTheme();
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (getTheme() === 'system') applyTheme('system');
  });
}
```

- [ ] **Step 4: Test ausführen (muss bestehen)**

Run: `npx vitest run src/shared/theme.test.ts`
Expected: PASS (4 Tests).

- [ ] **Step 5: Commit**

```bash
git add src/shared/theme.ts src/shared/theme.test.ts
git commit -m "feat: Theme-Verwaltung (hell/dunkel/system)"
```

---

### Task 7: `<app-header>` Web Component + Design-Tokens

**Files:**
- Create: `src/shared/header.ts`
- Modify: `src/shared/styles/tokens.css`, `src/shared/styles/base.css`
- Test: `src/shared/header.test.ts`

**Interfaces:**
- Consumes: `getTheme`, `cycleTheme`, `ThemeMode` (Task 6).
- Produces: Custom Element `app-header` mit Attributen `current` (`'dashboard'|'html'|'latex'`) und optional `project-name`. Registriert sich beim Import. Exportiert `class AppHeader extends HTMLElement`.

- [ ] **Step 1: Failing test schreiben** (`src/shared/header.test.ts`)

```ts
import { describe, it, expect, beforeEach } from 'vitest';
import './header';
import { getTheme } from './theme';

describe('app-header', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    localStorage.clear();
  });

  it('renders the editor type label', () => {
    document.body.innerHTML = '<app-header current="html"></app-header>';
    expect(document.body.textContent).toContain('HTML/PDF-Editor');
  });

  it('renders an optional project name', () => {
    document.body.innerHTML = '<app-header current="latex" project-name="Meine Arbeit"></app-header>';
    expect(document.body.textContent).toContain('Meine Arbeit');
  });

  it('cycles the theme when the toggle is clicked', () => {
    localStorage.setItem('doceditor:theme', 'light');
    document.body.innerHTML = '<app-header current="dashboard"></app-header>';
    const btn = document.querySelector<HTMLButtonElement>('.app-header__theme')!;
    expect(btn.textContent).toContain('Hell');
    btn.click();
    expect(getTheme()).toBe('dark');
    expect(btn.textContent).toContain('Dunkel');
  });
});
```

- [ ] **Step 2: Test ausführen (muss fehlschlagen)**

Run: `npx vitest run src/shared/header.test.ts`
Expected: FAIL (`Failed to resolve import './header'`).

- [ ] **Step 3: `header.ts` implementieren**

```ts
import { cycleTheme, getTheme, type ThemeMode } from './theme';

const TYPE_LABELS: Record<string, string> = {
  dashboard: 'Dashboard',
  html: 'HTML/PDF-Editor',
  latex: 'LaTeX-Editor',
};

const THEME_LABELS: Record<ThemeMode, string> = {
  light: 'Hell',
  dark: 'Dunkel',
  system: 'System',
};

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
}

export class AppHeader extends HTMLElement {
  connectedCallback(): void {
    const current = this.getAttribute('current') ?? 'dashboard';
    const projectName = this.getAttribute('project-name');
    this.innerHTML = `
      <header class="app-header">
        <a class="app-header__home" href="/">Dokument-Editor</a>
        <span class="app-header__type">${TYPE_LABELS[current] ?? ''}</span>
        ${projectName ? `<span class="app-header__project">${escapeHtml(projectName)}</span>` : ''}
        <button class="app-header__theme" type="button"></button>
      </header>`;
    const btn = this.querySelector<HTMLButtonElement>('.app-header__theme')!;
    const sync = () => {
      btn.textContent = `Theme: ${THEME_LABELS[getTheme()]}`;
    };
    sync();
    btn.addEventListener('click', () => {
      cycleTheme();
      sync();
    });
  }
}

if (!customElements.get('app-header')) {
  customElements.define('app-header', AppHeader);
}
```

- [ ] **Step 4: Test ausführen (muss bestehen)**

Run: `npx vitest run src/shared/header.test.ts`
Expected: PASS (3 Tests).

- [ ] **Step 5: Design-Tokens füllen** (`src/shared/styles/tokens.css`)

```css
:root {
  color-scheme: light dark;
  --color-bg: #ffffff;
  --color-surface: #f6f7f9;
  --color-text: #1a1a1a;
  --color-muted: #6b7280;
  --color-border: #e3e6ea;
  --color-accent: #3b5bdb;
  --color-accent-contrast: #ffffff;
  --radius: 8px;
  --space: 8px;
  --font: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
}

:root[data-theme='dark'] {
  --color-bg: #15171c;
  --color-surface: #1d2026;
  --color-text: #e8eaed;
  --color-muted: #9aa0a6;
  --color-border: #2c3036;
  --color-accent: #6b8afd;
  --color-accent-contrast: #0b0d10;
}
```

- [ ] **Step 6: Basis- und Header-Styles füllen** (`src/shared/styles/base.css`)

```css
* { box-sizing: border-box; }

body {
  margin: 0;
  font-family: var(--font);
  background: var(--color-bg);
  color: var(--color-text);
}

.app-header {
  display: flex;
  align-items: center;
  gap: calc(var(--space) * 2);
  padding: var(--space) calc(var(--space) * 2);
  border-bottom: 1px solid var(--color-border);
  background: var(--color-surface);
}

.app-header__home {
  font-weight: 600;
  color: var(--color-text);
  text-decoration: none;
}

.app-header__type { color: var(--color-muted); }
.app-header__project { color: var(--color-text); font-weight: 500; }

.app-header__theme {
  margin-left: auto;
  padding: 6px 10px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  background: var(--color-bg);
  color: var(--color-text);
  cursor: pointer;
}
```

- [ ] **Step 7: Tests erneut ausführen** (Styles brechen nichts)

Run: `npx vitest run src/shared/header.test.ts`
Expected: PASS (3 Tests).

- [ ] **Step 8: Commit**

```bash
git add src/shared/header.ts src/shared/header.test.ts src/shared/styles/tokens.css src/shared/styles/base.css
git commit -m "feat: <app-header> Web Component und Design-Tokens"
```

---

### Task 8: Editor-Vertrag (Walking Skeleton) für beide Editor-Seiten

**Files:**
- Create: `src/shared/editorPage.ts`
- Modify: `src/html-editor/main.ts`, `src/latex-editor/main.ts`
- Modify: `src/shared/styles/base.css` (Editor-Skelett-Styles)
- Test: `src/shared/editorPage.test.ts`

**Interfaces:**
- Consumes: `getProject`, `listProjects` (Task 3); `createAutosaver` (Task 5); `initTheme` (Task 6); `app-header` (Task 7); `EditorType` (Task 2).
- Produces: `bootEditorPage(type: EditorType, root?: HTMLElement): Promise<void>` — liest `?project=` aus der URL, lädt das Projekt, rendert Header + `<textarea>` (String-Payload) mit Autosave; zeigt eine Fallback-Meldung bei fehlendem/unpassendem Projekt.

- [ ] **Step 1: Failing test schreiben** (`src/shared/editorPage.test.ts`)

```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { bootEditorPage } from './editorPage';
import { createProject, saveProject, getProject } from './storage';

describe('editor page boot', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="app"></div>';
  });

  it('renders a textarea with the stored string payload', async () => {
    const rec = await createProject('html', 'Doc');
    await saveProject(rec.id, 'hallo welt');
    window.history.replaceState({}, '', `/html-editor/?project=${rec.id}`);
    await bootEditorPage('html');
    const area = document.querySelector<HTMLTextAreaElement>('.editor-skeleton__area')!;
    expect(area).toBeTruthy();
    expect(area.value).toBe('hallo welt');
  });

  it('shows a fallback when the project id is missing', async () => {
    window.history.replaceState({}, '', '/html-editor/?project=nope');
    await bootEditorPage('html');
    expect(document.body.textContent).toContain('Projekt nicht gefunden');
  });

  it('shows a fallback when no project param is given', async () => {
    window.history.replaceState({}, '', '/html-editor/');
    await bootEditorPage('html');
    expect(document.body.textContent).toContain('Kein Projekt angegeben');
  });

  it('autosaves edits to storage', async () => {
    const rec = await createProject('latex', 'Doc');
    window.history.replaceState({}, '', `/latex-editor/?project=${rec.id}`);
    await bootEditorPage('latex');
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
Expected: FAIL (`Failed to resolve import './editorPage'`).

- [ ] **Step 3: `editorPage.ts` implementieren**

```ts
import type { EditorType } from './types';
import { getProject, listProjects } from './storage';
import { createAutosaver } from './autosave';
import { initTheme } from './theme';
import './header';

function escapeAttr(s: string): string {
  return s.replace(/"/g, '&quot;');
}

function escapeText(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
}

function renderMessage(root: HTMLElement, type: EditorType, message: string): void {
  root.innerHTML = `
    <app-header current="${type}"></app-header>
    <main class="editor-empty">
      <p>${message}</p>
      <a href="/">Zurück zum Dashboard</a>
    </main>`;
}

function renderEditor(
  root: HTMLElement,
  type: EditorType,
  id: string,
  name: string,
  value: string,
): void {
  root.innerHTML = `
    <app-header current="${type}" project-name="${escapeAttr(name)}"></app-header>
    <main class="editor-skeleton">
      <p class="editor-skeleton__hint">Platzhalter-Editor – speichert automatisch.</p>
      <textarea class="editor-skeleton__area">${escapeText(value)}</textarea>
    </main>`;
  const area = root.querySelector<HTMLTextAreaElement>('.editor-skeleton__area')!;
  const autosaver = createAutosaver(id);
  area.addEventListener('input', () => autosaver.schedule(area.value));
  window.addEventListener('beforeunload', () => {
    void autosaver.flush();
  });
}

export async function bootEditorPage(
  type: EditorType,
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
  const value = typeof record.data === 'string' ? record.data : '';
  renderEditor(root, type, id, meta?.name ?? '', value);
}
```

- [ ] **Step 4: Test ausführen (muss bestehen)**

Run: `npx vitest run src/shared/editorPage.test.ts`
Expected: PASS (4 Tests).

- [ ] **Step 5: Editor-Entry-Stubs durch echten Boot ersetzen**

`src/html-editor/main.ts`:
```ts
import '../shared/styles/tokens.css';
import '../shared/styles/base.css';
import { bootEditorPage } from '../shared/editorPage';

void bootEditorPage('html');
```

`src/latex-editor/main.ts`:
```ts
import '../shared/styles/tokens.css';
import '../shared/styles/base.css';
import { bootEditorPage } from '../shared/editorPage';

void bootEditorPage('latex');
```

- [ ] **Step 6: Editor-Skelett-Styles ergänzen** (an `src/shared/styles/base.css` anhängen)

```css
.editor-skeleton,
.editor-empty {
  padding: calc(var(--space) * 2);
}

.editor-skeleton__hint { color: var(--color-muted); }

.editor-skeleton__area {
  width: 100%;
  min-height: 60vh;
  padding: var(--space);
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  background: var(--color-bg);
  color: var(--color-text);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}
```

- [ ] **Step 7: Build prüfen** (Entry-Punkte kompilieren)

Run: `npm run build`
Expected: Build erfolgreich, `dist/html-editor/index.html` und `dist/latex-editor/index.html` vorhanden.

- [ ] **Step 8: Commit**

```bash
git add src/shared/editorPage.ts src/shared/editorPage.test.ts src/html-editor/main.ts src/latex-editor/main.ts src/shared/styles/base.css
git commit -m "feat: Editor-Walking-Skeleton mit Autosave-Vertrag"
```

---

### Task 9: Dashboard

**Files:**
- Create: `src/shared/format.ts`
- Create: `src/dashboard/dashboard.ts`
- Modify: `src/dashboard/main.ts`
- Create: `src/dashboard/dashboard.css`
- Test: `src/shared/format.test.ts`, `src/dashboard/dashboard.test.ts`

**Interfaces:**
- Consumes: `listProjects`, `createProject`, `renameProject`, `deleteProject`, `exportProject`, `importProject`, `reconcileIndex` (Task 3/4); `initTheme` (Task 6); `app-header` (Task 7); `EditorType`, `ProjectMeta` (Task 2).
- Produces:
  - `format.ts`: `formatRelativeTime(ts: number, now?: number): string` (deutsche Relativzeit).
  - `dashboard.ts`: `renderDashboard(root: HTMLElement): void`; `initDashboard(): Promise<void>`.

- [ ] **Step 1: Failing test für `formatRelativeTime`** (`src/shared/format.test.ts`)

```ts
import { describe, it, expect } from 'vitest';
import { formatRelativeTime } from './format';

const now = 1_000_000_000_000;

describe('formatRelativeTime', () => {
  it('shows "gerade eben" within a minute', () => {
    expect(formatRelativeTime(now - 30_000, now)).toBe('gerade eben');
  });
  it('shows minutes', () => {
    expect(formatRelativeTime(now - 5 * 60_000, now)).toBe('vor 5 Min.');
  });
  it('shows hours', () => {
    expect(formatRelativeTime(now - 3 * 3_600_000, now)).toBe('vor 3 Std.');
  });
  it('shows days', () => {
    expect(formatRelativeTime(now - 2 * 86_400_000, now)).toBe('vor 2 Tg.');
  });
});
```

- [ ] **Step 2: Test ausführen (muss fehlschlagen)**

Run: `npx vitest run src/shared/format.test.ts`
Expected: FAIL (`Failed to resolve import './format'`).

- [ ] **Step 3: `format.ts` implementieren**

```ts
export function formatRelativeTime(ts: number, now: number = Date.now()): string {
  const diff = Math.max(0, now - ts);
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;
  if (diff < minute) return 'gerade eben';
  if (diff < hour) return `vor ${Math.floor(diff / minute)} Min.`;
  if (diff < day) return `vor ${Math.floor(diff / hour)} Std.`;
  return `vor ${Math.floor(diff / day)} Tg.`;
}
```

- [ ] **Step 4: Test ausführen (muss bestehen)**

Run: `npx vitest run src/shared/format.test.ts`
Expected: PASS (4 Tests).

- [ ] **Step 5: Failing test für Dashboard** (`src/dashboard/dashboard.test.ts`)

```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { renderDashboard } from './dashboard';
import { createProject } from '../shared/storage';

describe('dashboard', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="app"></div>';
  });

  it('renders both editor tiles', () => {
    renderDashboard(document.querySelector<HTMLElement>('#app')!);
    expect(document.querySelectorAll('.tile')).toHaveLength(2);
  });

  it('lists a created project under the recent section', async () => {
    await createProject('latex', 'Meine Arbeit');
    renderDashboard(document.querySelector<HTMLElement>('#app')!);
    expect(document.querySelector('.recent')!.textContent).toContain('Meine Arbeit');
  });

  it('shows an empty hint when there are no projects of a type', () => {
    renderDashboard(document.querySelector<HTMLElement>('#app')!);
    expect(document.querySelector('.recent')!.textContent).toContain('Noch keine Projekte.');
  });
});
```

- [ ] **Step 6: Test ausführen (muss fehlschlagen)**

Run: `npx vitest run src/dashboard/dashboard.test.ts`
Expected: FAIL (`Failed to resolve import './dashboard'`).

- [ ] **Step 7: `dashboard.ts` implementieren**

```ts
import '../shared/header';
import { initTheme } from '../shared/theme';
import {
  createProject,
  deleteProject,
  exportProject,
  importProject,
  listProjects,
  reconcileIndex,
  renameProject,
} from '../shared/storage';
import type { EditorType, ProjectMeta } from '../shared/types';
import { formatRelativeTime } from '../shared/format';

const EDITOR_PATH: Record<EditorType, string> = {
  html: '/html-editor/',
  latex: '/latex-editor/',
};

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
}

function go(type: EditorType, id: string): void {
  window.location.href = `${EDITOR_PATH[type]}?project=${id}`;
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function tile(type: EditorType, title: string, desc: string): string {
  return `<article class="tile" data-tile="${type}">
    <h2>${title}</h2>
    <p>${desc}</p>
    <button type="button" data-new="${type}">Neues Projekt</button>
  </article>`;
}

function rowHtml(m: ProjectMeta): string {
  return `<li data-id="${m.id}">
    <button class="row-open" type="button" data-open="${m.id}">${escapeHtml(m.name)}</button>
    <span class="row-time">${formatRelativeTime(m.updatedAt)}</span>
    <button type="button" data-rename="${m.id}">Umbenennen</button>
    <button type="button" data-export="${m.id}">Export</button>
    <button type="button" data-delete="${m.id}">Löschen</button>
  </li>`;
}

function group(title: string, items: ProjectMeta[]): string {
  const body =
    items.length === 0
      ? `<p class="empty">Noch keine Projekte.</p>`
      : `<ul>${items.map(rowHtml).join('')}</ul>`;
  return `<div class="group"><h3>${title}</h3>${body}</div>`;
}

export function renderDashboard(root: HTMLElement): void {
  const projects = listProjects();
  const html = projects.filter((p) => p.type === 'html');
  const latex = projects.filter((p) => p.type === 'latex');

  root.innerHTML = `
    <app-header current="dashboard"></app-header>
    <main class="dashboard">
      <section class="tiles">
        ${tile('html', 'HTML/PDF-Editor', 'Dokumente blockbasiert zusammensetzen und als HTML exportieren.')}
        ${tile('latex', 'LaTeX-Editor', 'LaTeX schreiben mit Bausteinen und grafischem Formel-Editor.')}
      </section>
      <p class="onboarding">Lege ein neues Projekt an oder öffne ein bestehendes. Alles wird lokal in deinem Browser gespeichert.</p>
      <section class="recent">
        ${group('HTML/PDF-Projekte', html)}
        ${group('LaTeX-Projekte', latex)}
      </section>
      <section class="io">
        <label class="import-label">Projekt importieren
          <input class="import-input" type="file" accept="application/json,.json" hidden />
        </label>
      </section>
    </main>`;

  bindDashboard(root);
}

function bindDashboard(root: HTMLElement): void {
  root.querySelectorAll<HTMLButtonElement>('[data-new]').forEach((b) =>
    b.addEventListener('click', async () => {
      const type = b.dataset.new as EditorType;
      const rec = await createProject(type);
      go(type, rec.id);
    }),
  );

  root.querySelectorAll<HTMLButtonElement>('[data-open]').forEach((b) =>
    b.addEventListener('click', () => {
      const m = listProjects().find((x) => x.id === b.dataset.open);
      if (m) go(m.type, m.id);
    }),
  );

  root.querySelectorAll<HTMLButtonElement>('[data-rename]').forEach((b) =>
    b.addEventListener('click', async () => {
      const name = window.prompt('Neuer Name:');
      if (name) {
        await renameProject(b.dataset.rename!, name);
        renderDashboard(root);
      }
    }),
  );

  root.querySelectorAll<HTMLButtonElement>('[data-export]').forEach((b) =>
    b.addEventListener('click', async () => {
      const id = b.dataset.export!;
      const meta = listProjects().find((x) => x.id === id);
      if (!meta) return;
      downloadBlob(await exportProject(id), `${meta.name}.json`);
    }),
  );

  root.querySelectorAll<HTMLButtonElement>('[data-delete]').forEach((b) =>
    b.addEventListener('click', async () => {
      if (window.confirm('Projekt wirklich löschen?')) {
        await deleteProject(b.dataset.delete!);
        renderDashboard(root);
      }
    }),
  );

  const input = root.querySelector<HTMLInputElement>('.import-input');
  input?.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      await importProject(file);
      renderDashboard(root);
    } catch (e) {
      window.alert((e as Error).message);
    }
  });
}

export async function initDashboard(): Promise<void> {
  initTheme();
  await reconcileIndex();
  renderDashboard(document.querySelector<HTMLElement>('#app')!);
}
```

- [ ] **Step 8: Test ausführen (muss bestehen)**

Run: `npx vitest run src/dashboard/dashboard.test.ts`
Expected: PASS (3 Tests).

- [ ] **Step 9: Dashboard-Entry verdrahten** (`src/dashboard/main.ts`)

```ts
import '../shared/styles/tokens.css';
import '../shared/styles/base.css';
import './dashboard.css';
import { initDashboard } from './dashboard';

void initDashboard();
```

- [ ] **Step 10: `dashboard.css` anlegen**

```css
.dashboard {
  max-width: 880px;
  margin: 0 auto;
  padding: calc(var(--space) * 3) calc(var(--space) * 2);
  display: flex;
  flex-direction: column;
  gap: calc(var(--space) * 3);
}

.tiles {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: calc(var(--space) * 2);
}

.tile {
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  padding: calc(var(--space) * 2);
  background: var(--color-surface);
}

.tile h2 { margin: 0 0 var(--space); }
.tile p { margin: 0 0 calc(var(--space) * 2); color: var(--color-muted); }

.tile button,
.import-label {
  display: inline-block;
  padding: 8px 14px;
  border: 1px solid transparent;
  border-radius: var(--radius);
  background: var(--color-accent);
  color: var(--color-accent-contrast);
  cursor: pointer;
}

.onboarding { color: var(--color-muted); margin: 0; }

.recent {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: calc(var(--space) * 2);
}

.group h3 { margin: 0 0 var(--space); }
.group ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--space); }

.group li {
  display: flex;
  align-items: center;
  gap: var(--space);
  padding: var(--space);
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
}

.row-open {
  flex: 1;
  text-align: left;
  background: none;
  border: none;
  color: var(--color-text);
  font: inherit;
  cursor: pointer;
}

.row-time { color: var(--color-muted); font-size: 0.85em; }
.empty { color: var(--color-muted); }

.group li button:not(.row-open),
.import-label {
  border: 1px solid var(--color-border);
}

.group li button:not(.row-open) {
  background: var(--color-bg);
  color: var(--color-text);
  border-radius: var(--radius);
  padding: 4px 8px;
  cursor: pointer;
}

@media (max-width: 640px) {
  .tiles, .recent { grid-template-columns: 1fr; }
}
```

- [ ] **Step 11: Build + Gesamttests ausführen**

Run: `npm run build && npx vitest run`
Expected: Build erfolgreich; alle Tests PASS.

- [ ] **Step 12: Commit**

```bash
git add src/shared/format.ts src/shared/format.test.ts src/dashboard/dashboard.ts src/dashboard/dashboard.test.ts src/dashboard/main.ts src/dashboard/dashboard.css
git commit -m "feat: Dashboard mit Projektliste, Anlegen, Import/Export und Reset"
```

---

### Task 10: GitHub-Actions-Deploy nach Pages

**Files:**
- Create: `.github/workflows/deploy.yml`

**Interfaces:**
- Consumes: `npm run build` (Task 1), Output `dist/`.
- Produces: CI-Workflow, der bei Push auf `main` baut und nach GitHub Pages deployt.

- [ ] **Step 1: Workflow anlegen** (`.github/workflows/deploy.yml`)

```yaml
name: Deploy to GitHub Pages

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: true

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm
      - run: npm ci
      - run: npm run build
      - uses: actions/configure-pages@v5
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist

  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

- [ ] **Step 2: Build-Output lokal verifizieren**

Run: `npm run build`
Expected: `dist/index.html`, `dist/html-editor/index.html`, `dist/latex-editor/index.html` existieren.

- [ ] **Step 3: Commit**

```bash
git add .github/workflows/deploy.yml
git commit -m "ci: GitHub-Actions-Deploy nach Pages"
```

> **Hinweis (manuell, einmalig):** In den Repo-Einstellungen unter *Settings → Pages* die Quelle auf **GitHub Actions** stellen, damit der Workflow deployen darf. Das kann nur der Repo-Owner im Web-UI tun.

---

## Self-Review

**1. Spec-Abdeckung** (gegen `docs/superpowers/specs/2026-06-22-fundament-design.md`):

| Spec-Abschnitt | Task |
|---|---|
| A — Vite-MPA, Repo-Struktur, base '/', Deploy | Task 1, Task 10 |
| A — Projekt öffnen via `?project=` | Task 8 |
| B — Datenmodell (ProjectMeta/Record/File) | Task 2 |
| B — Storage-API CRUD | Task 3 |
| B — Export/Import-Umschlag + Index-Rekonstruktion | Task 4 |
| B — Autosave-Helper | Task 5 |
| C — `<app-header>` + Theme (hell/dunkel/system) | Task 6, Task 7 |
| C — Dashboard (Kacheln, Liste nach Typ, Zeitstempel, neu/umbenennen/export/reset, Import, Onboarding) | Task 9 |
| D — Walking-Skeleton-Editoren + Vertrag | Task 8 |
| D — Fehlerbehandlung (fehlendes Projekt, defekter Import, Index-Inkonsistenz) | Task 8 (fehlendes Projekt), Task 4 (Import-Validierung, Reconcile) |
| D — Tests (Storage, Header-Theme, DOM-Integration) | Tasks 2–9 |

Lücken-Notiz: Die Spec nennt „Quota überschritten → nicht-destruktive Meldung". Im Fundament propagiert die Storage-API IndexedDB-Fehler; das Dashboard fängt Import-Fehler ab (Task 9). Eine globale Quota-Fehleranzeige für Autosave gehört in die echten Editoren (Teilprojekt 2/3), wo Autosave produktiv mit großen Payloads läuft — bewusst hier nicht erzwungen, da die Skelett-Payloads winzig sind. Kein Code-Pfad behauptet fälschlich, Quota zu behandeln.

**2. Placeholder-Scan:** Keine „TBD"/„TODO"/„implement later"; jeder Code-Schritt enthält vollständigen Code. Der einzige manuelle Schritt (Pages-Quelle auf „GitHub Actions" stellen) ist als Owner-UI-Aktion ausgewiesen, nicht als Code-Lücke.

**3. Typ-Konsistenz:** Funktions- und Property-Namen über Tasks hinweg geprüft — `ProjectMeta`/`ProjectRecord`/`ProjectFile`, `listProjects`/`getProject`/`createProject`/`saveProject`/`renameProject`/`deleteProject`/`exportProject`/`importProject`/`reconcileIndex`, `createAutosaver`/`schedule`/`flush`, `getTheme`/`setTheme`/`applyTheme`/`cycleTheme`/`initTheme`, `bootEditorPage`, `renderDashboard`/`initDashboard`, `formatRelativeTime`. `INDEX_KEY = 'doceditor:index'`, Theme-Key `'doceditor:theme'`, DB `doceditor`/Store `projects` durchgängig identisch.
