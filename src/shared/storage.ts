import type { EditorType, ProjectFile, ProjectMeta, ProjectRecord } from './types';
import { idbDelete, idbGet, idbGetAll, idbPut } from './idb';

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
  const index = readIndex();
  const meta = index.find((m) => m.id === id);
  if (!meta) throw new Error(`Projekt ${id} nicht im Index gefunden`);
  await idbPut({ ...existing, data });
  meta.updatedAt = Date.now();
  writeIndex(index);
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
  const p = v.project as Record<string, unknown> | null;
  if (typeof p !== 'object' || p === null || Array.isArray(p)) return false;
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
