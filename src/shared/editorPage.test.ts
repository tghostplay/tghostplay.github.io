import { describe, it, expect, beforeEach } from 'vitest';
import { bootEditorPage } from './editorPage';
import { createProject, saveProject, getProject } from './storage';

describe('editor page boot', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="app"></div>';
  });

  it('renders a textarea with the stored string payload', async () => {
    const rec = await createProject('html', 'Doc');
    await saveProject(rec.id, 'hallo welt');
    window.history.replaceState({}, '', `/html-editor/?project=${rec.id}`);
    await bootEditorPage('html');
    const area = document.querySelector<HTMLTextAreaElement>('.editor-skeleton__area')!;
    expect(area).toBeTruthy();
    expect(area.value).toBe('hallo welt');
  });

  it('shows a fallback when the project id is missing', async () => {
    window.history.replaceState({}, '', '/html-editor/?project=nope');
    await bootEditorPage('html');
    expect(document.body.textContent).toContain('Projekt nicht gefunden');
  });

  it('shows a fallback when no project param is given', async () => {
    window.history.replaceState({}, '', '/html-editor/');
    await bootEditorPage('html');
    expect(document.body.textContent).toContain('Kein Projekt angegeben');
  });

  it('autosaves edits to storage', async () => {
    const rec = await createProject('latex', 'Doc');
    window.history.replaceState({}, '', `/latex-editor/?project=${rec.id}`);
    await bootEditorPage('latex');
    const area = document.querySelector<HTMLTextAreaElement>('.editor-skeleton__area')!;
    area.value = 'neuer text';
    area.dispatchEvent(new Event('input'));
    await new Promise((r) => setTimeout(r, 900));
    expect((await getProject(rec.id))!.data).toBe('neuer text');
  });
});
