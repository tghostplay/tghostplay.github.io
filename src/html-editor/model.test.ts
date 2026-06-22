import { describe, it, expect } from 'vitest';
import { createBlock, emptyDoc, isHtmlDoc, styleDecls } from './model';

describe('model', () => {
  it('creates a heading block with defaults', () => {
    const b = createBlock('heading');
    expect(b.type).toBe('heading');
    if (b.type === 'heading') expect(b.level).toBe(2);
    expect(b.id).toBeTruthy();
  });

  it('creates a table block with a 2x2 grid', () => {
    const b = createBlock('table');
    expect(b.type).toBe('table');
    if (b.type === 'table') {
      expect(b.rows).toHaveLength(2);
      expect(b.rows[0]).toHaveLength(2);
      expect(b.headerRow).toBe(true);
    }
  });

  it('emptyDoc is A4 with no blocks', () => {
    const d = emptyDoc();
    expect(d.docVersion).toBe(1);
    expect(d.page.size).toBe('A4');
    expect(d.blocks).toEqual([]);
  });

  it('isHtmlDoc accepts a valid doc and rejects junk', () => {
    expect(isHtmlDoc(emptyDoc())).toBe(true);
    expect(isHtmlDoc({ docVersion: 2 })).toBe(false);
    expect(isHtmlDoc('x')).toBe(false);
    expect(isHtmlDoc(null)).toBe(false);
    expect(isHtmlDoc({ docVersion: 1, page: {} })).toBe(false);
  });

  it('styleDecls emits pt for font and mm for spacing', () => {
    const css = styleDecls({ fontSize: 12, marginTop: 5, align: 'center' });
    expect(css).toContain('font-size:12pt');
    expect(css).toContain('margin-top:5mm');
    expect(css).toContain('text-align:center');
  });
});
