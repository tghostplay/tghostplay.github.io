import { describe, it, expect, beforeEach } from 'vitest';
import { bootEditorPage } from './editorPage';
import { placeholderRenderer } from './placeholderEditor';
import { createProject, saveProject, getProject } from './storage';

describe('editor page boot', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="app"></div>';
  });

  it('renders editor content via the provided renderer', async () => {
    const rec = await createProject('html', 'Doc');
    await saveProject(rec.id, 'hallo welt');
    window.history.replaceState({}, '', `/html-editor/?project=${rec.id}`);
    await bootEditorPage('html', placeholderRenderer);
    const area = document.querySelector<HTMLTextAreaElement>('.editor-skeleton__area')!;
    expect(area).toBeTruthy();
    expect(area.value).toBe('hallo welt');
  });

  it('mounts the renderer inside an .editor-mount under the header', async () => {
    const rec = await createProject('html', 'Doc');
    window.history.replaceState({}, '', `/html-editor/?project=${rec.id}`);
    let receivedRoot: HTMLElement | null = null;
    await bootEditorPage('html', (ctx) => {
      receivedRoot = ctx.root;
    });
    expect(receivedRoot).toBeTruthy();
    expect(receivedRoot!.classList.contains('editor-mount')).toBe(true);
  });

  it('does NOT call the renderer when the project is missing', async () => {
    window.history.replaceState({}, '', '/html-editor/?project=nope');
    let called = false;
    await bootEditorPage('html', () => {
      called = true;
    });
    expect(called).toBe(false);
    expect(document.body.textContent).toContain('Projekt nicht gefunden');
  });

  it('does NOT call the renderer when no project param is given', async () => {
    window.history.replaceState({}, '', '/html-editor/');
    let called = false;
    await bootEditorPage('html', () => {
      called = true;
    });
    expect(called).toBe(false);
    expect(document.body.textContent).toContain('Kein Projekt angegeben');
  });

  it('autosaves edits through the placeholder renderer', async () => {
    const rec = await createProject('latex', 'Doc');
    window.history.replaceState({}, '', `/latex-editor/?project=${rec.id}`);
    await bootEditorPage('latex', placeholderRenderer);
    const area = document.querySelector<HTMLTextAreaElement>('.editor-skeleton__area')!;
    area.value = 'neuer text';
    area.dispatchEvent(new Event('input'));
    await new Promise((r) => setTimeout(r, 900));
    expect((await getProject(rec.id))!.data).toBe('neuer text');
  });
});
