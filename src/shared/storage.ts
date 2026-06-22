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
