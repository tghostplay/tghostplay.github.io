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
