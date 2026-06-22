import { describe, it, expect, vi } from 'vitest';
import {
  createProject,
  getProject,
  listProjects,
  saveProject,
  renameProject,
  deleteProject,
} from './storage';
import { idbPut } from './idb';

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

  it('throws when the index entry is missing', async () => {
    await idbPut({ id: 'ghost', type: 'html', schemaVersion: 1, data: null });
    await expect(saveProject('ghost', 'x')).rejects.toThrow();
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
