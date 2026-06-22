import { describe, it, expect } from 'vitest';
import { exportHtml } from './htmlExport';
import { emptyDoc } from '../model';
import type { HtmlDoc } from '../model';

function docWith(blocks: HtmlDoc['blocks']): HtmlDoc {
  return { ...emptyDoc(), blocks };
}

describe('htmlExport (part 1)', () => {
  it('emits a standalone document with an @page rule and no script', () => {
    const html = exportHtml(emptyDoc());
    expect(html).toContain('<!doctype html>');
    expect(html).toContain('@page');
    expect(html).toContain('size: A4');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('grid');
  });

  it('renders headings and paragraphs with escaped text', () => {
    const html = exportHtml(
      docWith([
        { id: '1', type: 'heading', level: 2, text: 'Titel <x>', style: {} },
        { id: '2', type: 'paragraph', text: 'Hallo & Co', style: { fontSize: 11 } },
      ]),
    );
    expect(html).toContain('<h2');
    expect(html).toContain('Titel &lt;x&gt;');
    expect(html).toContain('Hallo &amp; Co');
    expect(html).toContain('font-size:11pt');
  });

  it('renders a page break as break-before:page', () => {
    const html = exportHtml(docWith([{ id: '1', type: 'pagebreak' }]));
    expect(html).toContain('break-before:page');
  });
});
