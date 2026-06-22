import { saveProject } from './storage';

export interface Autosaver {
  schedule(data: unknown): void;
  flush(): Promise<void>;
}

export function createAutosaver(id: string, delay = 800): Autosaver {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pending: unknown = undefined;
  let dirty = false;

  return {
    schedule(data: unknown) {
      pending = data;
      dirty = true;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        dirty = false;
        saveProject(id, pending).catch((err) => {
          console.error('[autosave] Speichern fehlgeschlagen', err);
        });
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
