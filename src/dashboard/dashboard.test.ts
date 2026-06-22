import { describe, it, expect, beforeEach } from 'vitest';
import { renderDashboard } from './dashboard';
import { createProject } from '../shared/storage';

describe('dashboard', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="app"></div>';
  });

  it('renders both editor tiles', () => {
    renderDashboard(document.querySelector<HTMLElement>('#app')!);
    expect(document.querySelectorAll('.tile')).toHaveLength(2);
  });

  it('lists a created project under the recent section', async () => {
    await createProject('latex', 'Meine Arbeit');
    renderDashboard(document.querySelector<HTMLElement>('#app')!);
    expect(document.querySelector('.recent')!.textContent).toContain('Meine Arbeit');
  });

  it('shows an empty hint when there are no projects of a type', () => {
    renderDashboard(document.querySelector<HTMLElement>('#app')!);
    expect(document.querySelector('.recent')!.textContent).toContain('Noch keine Projekte.');
  });
});
