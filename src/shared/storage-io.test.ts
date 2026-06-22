import { describe, it, expect } from 'vitest';
import { createProject, saveProject, exportProject, importProject, listProjects, reconcileIndex, getProject } from './storage';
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
    const imported = await getProject(meta.id);
    expect(imported!.data).toBe('payload');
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
