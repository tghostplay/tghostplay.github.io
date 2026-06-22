import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach } from 'vitest';
import { _resetForTests } from '../src/shared/idb';

afterEach(() => {
  localStorage.clear();
  globalThis.indexedDB = new IDBFactory();
  _resetForTests();
});
