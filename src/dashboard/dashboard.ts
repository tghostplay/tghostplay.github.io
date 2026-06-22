import '../shared/header';
import { initTheme } from '../shared/theme';
import {
  createProject,
  deleteProject,
  exportProject,
  importProject,
  listProjects,
  reconcileIndex,
  renameProject,
} from '../shared/storage';
import type { EditorType, ProjectMeta } from '../shared/types';
import { formatRelativeTime } from '../shared/format';
import { escapeAttr, escapeHtml } from '../shared/escape';

const EDITOR_PATH: Record<EditorType, string> = {
  html: '/html-editor/',
  latex: '/latex-editor/',
};

function go(type: EditorType, id: string): void {
  window.location.href = `${EDITOR_PATH[type]}?project=${id}`;
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function tile(type: EditorType, title: string, desc: string): string {
  return `<article class="tile" data-tile="${type}">
    <h2>${escapeHtml(title)}</h2>
    <p>${escapeHtml(desc)}</p>
    <button type="button" data-new="${type}">Neues Projekt</button>
  </article>`;
}

function rowHtml(m: ProjectMeta): string {
  return `<li data-id="${escapeAttr(m.id)}">
    <button class="row-open" type="button" data-open="${escapeAttr(m.id)}">${escapeHtml(m.name)}</button>
    <span class="row-time">${formatRelativeTime(m.updatedAt)}</span>
    <button type="button" data-rename="${escapeAttr(m.id)}">Umbenennen</button>
    <button type="button" data-export="${escapeAttr(m.id)}">Export</button>
    <button type="button" data-delete="${escapeAttr(m.id)}">Löschen</button>
  </li>`;
}

function group(title: string, items: ProjectMeta[]): string {
  const body =
    items.length === 0
      ? `<p class="empty">Noch keine Projekte.</p>`
      : `<ul>${items.map(rowHtml).join('')}</ul>`;
  return `<div class="group"><h3>${title}</h3>${body}</div>`;
}

export function renderDashboard(root: HTMLElement): void {
  const projects = listProjects();
  const html = projects.filter((p) => p.type === 'html');
  const latex = projects.filter((p) => p.type === 'latex');

  root.innerHTML = `
    <app-header current="dashboard"></app-header>
    <main class="dashboard">
      <section class="tiles">
        ${tile('html', 'HTML/PDF-Editor', 'Dokumente blockbasiert zusammensetzen und als HTML exportieren.')}
        ${tile('latex', 'LaTeX-Editor', 'LaTeX schreiben mit Bausteinen und grafischem Formel-Editor.')}
      </section>
      <p class="onboarding">Lege ein neues Projekt an oder öffne ein bestehendes. Alles wird lokal in deinem Browser gespeichert.</p>
      <section class="recent">
        ${group('HTML/PDF-Projekte', html)}
        ${group('LaTeX-Projekte', latex)}
      </section>
      <section class="io">
        <label class="import-label">Projekt importieren
          <input class="import-input" type="file" accept="application/json,.json" hidden />
        </label>
      </section>
    </main>`;

  bindDashboard(root);
}

function bindDashboard(root: HTMLElement): void {
  root.querySelectorAll<HTMLButtonElement>('[data-new]').forEach((b) =>
    b.addEventListener('click', async () => {
      const type = b.dataset.new as EditorType;
      const rec = await createProject(type);
      go(type, rec.id);
    }),
  );

  root.querySelectorAll<HTMLButtonElement>('[data-open]').forEach((b) =>
    b.addEventListener('click', () => {
      const m = listProjects().find((x) => x.id === b.dataset.open);
      if (m) go(m.type, m.id);
    }),
  );

  root.querySelectorAll<HTMLButtonElement>('[data-rename]').forEach((b) =>
    b.addEventListener('click', async () => {
      const name = window.prompt('Neuer Name:');
      if (name) {
        await renameProject(b.dataset.rename!, name);
        renderDashboard(root);
      }
    }),
  );

  root.querySelectorAll<HTMLButtonElement>('[data-export]').forEach((b) =>
    b.addEventListener('click', async () => {
      const id = b.dataset.export!;
      const meta = listProjects().find((x) => x.id === id);
      if (!meta) return;
      downloadBlob(await exportProject(id), `${meta.name}.json`);
    }),
  );

  root.querySelectorAll<HTMLButtonElement>('[data-delete]').forEach((b) =>
    b.addEventListener('click', async () => {
      if (window.confirm('Projekt wirklich löschen?')) {
        await deleteProject(b.dataset.delete!);
        renderDashboard(root);
      }
    }),
  );

  const input = root.querySelector<HTMLInputElement>('.import-input');
  input?.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      await importProject(file);
      renderDashboard(root);
    } catch (e) {
      window.alert((e as Error).message);
    }
  });
}

export async function initDashboard(): Promise<void> {
  initTheme();
  await reconcileIndex();
  renderDashboard(document.querySelector<HTMLElement>('#app')!);
}
