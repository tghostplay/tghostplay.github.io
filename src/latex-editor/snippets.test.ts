import { describe, it, expect } from 'vitest';
import { LATEX_SNIPPETS } from './snippets';

describe('snippets', () => {
  it('offers the full set of building blocks', () => {
    const ids = LATEX_SNIPPETS.map((s) => s.id);
    expect(ids).toEqual([
      'document', 'section', 'subsection', 'itemize', 'tabular',
      'figure', 'quote', 'equation', 'align', 'matrix', 'ref', 'cite',
    ]);
  });

  it('each snippet has a German label and code', () => {
    for (const s of LATEX_SNIPPETS) {
      expect(s.label.length).toBeGreaterThan(0);
      expect(s.code.length).toBeGreaterThan(0);
    }
  });

  it('the equation and document snippets contain the expected LaTeX', () => {
    const eq = LATEX_SNIPPETS.find((s) => s.id === 'equation')!;
    expect(eq.code).toContain('\\begin{equation}');
    const doc = LATEX_SNIPPETS.find((s) => s.id === 'document')!;
    expect(doc.code).toContain('\\documentclass');
    expect(doc.code).toContain('\\begin{document}');
  });
});
