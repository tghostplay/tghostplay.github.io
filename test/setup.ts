import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach } from 'vitest';
import { _resetForTests } from '../src/shared/idb';

afterEach(() => {
  localStorage.clear();
  globalThis.indexedDB = new IDBFactory();
  _resetForTests();
});

// CodeMirror 6 benötigt ResizeObserver; happy-dom liefert es nicht.
if (!('ResizeObserver' in globalThis)) {
  class ResizeObserverStub {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  (globalThis as { ResizeObserver?: unknown }).ResizeObserver = ResizeObserverStub;
}
