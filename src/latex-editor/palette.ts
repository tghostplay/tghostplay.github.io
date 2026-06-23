import type { Snippet } from './snippets';

export function mountPalette(
  container: HTMLElement,
  snippets: Snippet[],
  onInsert: (code: string) => void,
): void {
  container.textContent = '';
  const title = document.createElement('h2');
  title.className = 'lx-panel__title';
  title.textContent = 'Bausteine';
  container.append(title);

  for (const snippet of snippets) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'lx-palette__item';
    btn.dataset.id = snippet.id;
    btn.textContent = snippet.label;
    btn.addEventListener('click', () => onInsert(snippet.code));
    container.append(btn);
  }
}
