import type { EditorType } from './types';
import { getProject, listProjects } from './storage';
import { createAutosaver } from './autosave';
import { initTheme } from './theme';
import './header';
import { escapeAttr, escapeHtml } from './escape';

function renderMessage(root: HTMLElement, type: EditorType, message: string): void {
  root.innerHTML = `
    <app-header current="${type}"></app-header>
    <main class="editor-empty">
      <p>${message}</p>
      <a href="/">Zurück zum Dashboard</a>
    </main>`;
}

function renderEditor(
  root: HTMLElement,
  type: EditorType,
  id: string,
  name: string,
  value: string,
): void {
  root.innerHTML = `
    <app-header current="${type}" project-name="${escapeAttr(name)}"></app-header>
    <main class="editor-skeleton">
      <p class="editor-skeleton__hint">Platzhalter-Editor – speichert automatisch.</p>
      <textarea class="editor-skeleton__area">${escapeHtml(value)}</textarea>
    </main>`;
  const area = root.querySelector<HTMLTextAreaElement>('.editor-skeleton__area')!;
  const autosaver = createAutosaver(id);
  area.addEventListener('input', () => autosaver.schedule(area.value));
  window.addEventListener('beforeunload', () => {
    void autosaver.flush();
  });
}

export async function bootEditorPage(
  type: EditorType,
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
  const value = typeof record.data === 'string' ? record.data : '';
  renderEditor(root, type, id, meta?.name ?? '', value);
}
