import { cycleTheme, getTheme, type ThemeMode } from './theme';

const TYPE_LABELS: Record<string, string> = {
  dashboard: 'Dashboard',
  html: 'HTML/PDF-Editor',
  latex: 'LaTeX-Editor',
};

const THEME_LABELS: Record<ThemeMode, string> = {
  light: 'Hell',
  dark: 'Dunkel',
  system: 'System',
};

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
}

export class AppHeader extends HTMLElement {
  connectedCallback(): void {
    const current = this.getAttribute('current') ?? 'dashboard';
    const projectName = this.getAttribute('project-name');
    this.innerHTML = `
      <header class="app-header">
        <a class="app-header__home" href="/">Dokument-Editor</a>
        <span class="app-header__type">${escapeHtml(TYPE_LABELS[current] ?? '')}</span>
        ${projectName ? `<span class="app-header__project">${escapeHtml(projectName)}</span>` : ''}
        <button class="app-header__theme" type="button"></button>
      </header>`;
    const btn = this.querySelector<HTMLButtonElement>('.app-header__theme')!;
    const sync = () => {
      btn.textContent = `Design: ${THEME_LABELS[getTheme()]}`;
    };
    sync();
    btn.addEventListener('click', () => {
      cycleTheme();
      sync();
    });
  }
}

if (!customElements.get('app-header')) {
  customElements.define('app-header', AppHeader);
}
