import { describe, it, expect } from 'vitest';
import { emptyDoc, isLatexDoc, loadSource } from './model';

describe('latex model', () => {
  it('emptyDoc is version 1 with a documentclass skeleton', () => {
    const d = emptyDoc();
    expect(d.docVersion).toBe(1);
    expect(d.source).toContain('\\documentclass');
  });

  it('isLatexDoc accepts a valid doc and rejects junk', () => {
    expect(isLatexDoc(emptyDoc())).toBe(true);
    expect(isLatexDoc({ docVersion: 1 })).toBe(false);
    expect(isLatexDoc({ docVersion: 2, source: 'x' })).toBe(false);
    expect(isLatexDoc(null)).toBe(false);
    expect(isLatexDoc('x')).toBe(false);
  });

  it('loadSource reads from a LatexDoc, a bare string, or falls back', () => {
    expect(loadSource({ docVersion: 1, source: 'A' })).toBe('A');
    expect(loadSource('alt-string')).toBe('alt-string');
    expect(loadSource(null)).toContain('\\documentclass');
    expect(loadSource({})).toContain('\\documentclass');
    expect(loadSource('')).toContain('\\documentclass');
  });
});
