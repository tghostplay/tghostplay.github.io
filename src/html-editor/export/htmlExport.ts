import type { Block, HtmlDoc, PageConfig } from '../model';
import { styleDecls } from '../model';
import { escapeHtml } from '../../shared/escape';

const SIZE: Record<PageConfig['size'], string> = { A4: 'A4', Letter: 'letter', A5: 'A5' };

function pageCss(page: PageConfig): string {
  const m = page.margin;
  return `@page { size: ${SIZE[page.size]}; margin: ${m.top}mm ${m.right}mm ${m.bottom}mm ${m.left}mm; }`;
}

function styleAttr(decls: string): string {
  return decls ? ` style="${decls}"` : '';
}

function renderBlock(block: Block): string {
  switch (block.type) {
    case 'heading':
      return `<h${block.level}${styleAttr(styleDecls(block.style))}>${escapeHtml(block.text)}</h${block.level}>`;
    case 'paragraph':
      return `<p${styleAttr(styleDecls(block.style))}>${escapeHtml(block.text)}</p>`;
    case 'divider':
      return `<hr${styleAttr(styleDecls(block.style))}>`;
    case 'spacer':
      return `<div style="height:${block.height}mm"></div>`;
    case 'pagebreak':
      return `<div style="break-before:page;page-break-before:always;"></div>`;
    default:
      return '';
  }
}

export function exportHtml(doc: HtmlDoc): string {
  const body = doc.blocks.map(renderBlock).join('\n');
  return `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<style>
${pageCss(doc.page)}
body { font-family: serif; }
</style>
</head>
<body>
${body}
</body>
</html>`;
}
