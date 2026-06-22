import type { EditorType, ProjectMeta, ProjectRecord } from './types';
import { getProject, listProjects } from './storage';
import { createAutosaver, type Autosaver } from './autosave';
import { initTheme } from './theme';
import './header';
import { escapeAttr } from './escape';

export interface EditorContext {
  root: HTMLElement;
  id: string;
  record: ProjectRecord;
  meta: ProjectMeta | undefined;
  autosaver: Autosaver;
}

export type EditorRenderer = (ctx: EditorContext) => void;

function renderMessage(root: HTMLElement, type: EditorType, message: string): void {
  root.innerHTML = `
    <app-header current="${escapeAttr(type)}"></app-header>
    <main class="editor-empty">
      <p>${message}</p>
      <a href="/">Zurück zum Dashboard</a>
    </main>`;
}

export async function bootEditorPage(
  type: EditorType,
  renderContent: EditorRenderer,
  root: HTMLElement = document.querySelector<HTMLElement>('#app')!,
): Promise<void> {
  initTheme();
  const id = new URLSearchParams(window.location.search).get('project');
  if (!id) {
    renderMessage(root, type, 'Kein Projekt angegeben.');
    return;
  }
  const record = await getProject(id);
  if (!record || record.type !== type) {
    renderMessage(root, type, 'Projekt nicht gefunden.');
    return;
  }
  const meta = listProjects().find((m) => m.id === id);
  root.innerHTML = `
    <app-header current="${escapeAttr(type)}" project-name="${escapeAttr(meta?.name ?? '')}"></app-header>
    <main class="editor-mount"></main>`;
  const mount = root.querySelector<HTMLElement>('.editor-mount')!;
  const autosaver = createAutosaver(id);
  window.addEventListener('beforeunload', () => {
    void autosaver.flush();
  });
  renderContent({ root: mount, id, record, meta, autosaver });
}
