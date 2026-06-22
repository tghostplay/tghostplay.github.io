import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach } from 'vitest';

afterEach(() => {
  localStorage.clear();
  // Frische IndexedDB pro Test (Task 2 ergänzt das Reset des gecachten Connections).
  globalThis.indexedDB = new IDBFactory();
});
