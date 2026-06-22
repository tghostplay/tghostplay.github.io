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
