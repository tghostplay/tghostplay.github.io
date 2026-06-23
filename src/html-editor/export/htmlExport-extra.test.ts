import { describe, it, expect } from 'vitest';
import { exportHtml } from './htmlExport';
import { emptyDoc } from '../model';
import type { HtmlDoc } from '../model';

function docWith(partial: Partial<HtmlDoc>): HtmlDoc {
  return { ...emptyDoc(), ...partial };
}

describe('htmlExport (part 2)', () => {
  it('embeds an image with its data URL and alt', () => {
    const html = exportHtml(
      docWith({
        blocks: [{ id: '1', type: 'image', src: 'data:image/png;base64,AAA', alt: 'Logo', style: {} }],
      }),
    );
    expect(html).toContain('src="data:image/png;base64,AAA"');
    expect(html).toContain('alt="Logo"');
  });

  it('renders a table with a header row', () => {
    const html = exportHtml(
      docWith({
        blocks: [{ id: '1', type: 'table', headerRow: true, rows: [['A', 'B'], ['c', 'd']], style: {} }],
      }),
    );
    expect(html).toContain('<table');
    expect(html).toContain('<th');
    expect(html).toContain('<td');
    expect(html).not.toContain('grid');
  });

  it('renders an ordered list', () => {
    const html = exportHtml(
      docWith({ blocks: [{ id: '1', type: 'list', ordered: true, items: ['x', 'y'], style: {} }] }),
    );
    expect(html).toContain('<ol');
    expect(html).toContain('<li>x</li>');
  });

  it('emits header/footer margin boxes with page counter', () => {
    const html = exportHtml(
      docWith({
        page: {
          size: 'A4',
          margin: { top: 20, right: 20, bottom: 20, left: 20 },
          header: { text: 'Kopf', align: 'center' },
          footer: { text: 'Seite', align: 'center', showPageNumber: true },
        },
      }),
    );
    expect(html).toContain('@top-center');
    expect(html).toContain('@bottom-center');
    expect(html).toContain('counter(page)');
  });

  it('does not let header/footer text break out of the <style> block', () => {
    const html = exportHtml(
      docWith({
        page: {
          size: 'A4',
          margin: { top: 20, right: 20, bottom: 20, left: 20 },
          header: { text: '</style><script>alert(1)</script>', align: 'center' },
        },
      }),
    );
    expect(html).not.toContain('<script');
    expect(html).not.toContain('</style><script');
  });
});
