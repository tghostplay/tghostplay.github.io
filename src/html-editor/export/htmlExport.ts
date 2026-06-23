import type { Block, HtmlDoc, PageConfig } from '../model';
import { styleDecls } from '../model';
import { escapeAttr, escapeHtml } from '../../shared/escape';

const SIZE: Record<PageConfig['size'], string> = { A4: 'A4', Letter: 'letter', A5: 'A5' };

// Quote a string for safe use inside a CSS `content:` declaration that itself
// sits inside a <style> element. Escapes backslash, double-quote, and < > (so it
// cannot close the <style> element) plus control chars, via CSS hex escapes.
function cssString(s: string): string {
  const escaped = s.replace(/[\\"<>\x00-\x1F]/g, (c) => {
    if (c === '\\') return '\\\\';
    if (c === '"') return '\\"';
    return `\\${c.charCodeAt(0).toString(16)} `;
  });
  return `"${escaped}"`;
}

function marginBox(pos: 'top' | 'bottom', align: 'left' | 'center' | 'right', content: string): string {
  return `@${pos}-${align} { content: ${content}; }`;
}

function pageCss(page: PageConfig): string {
  const m = page.margin;
  const boxes: string[] = [];
  if (page.header) {
    boxes.push(marginBox('top', page.header.align, cssString(page.header.text)));
  }
  if (page.footer) {
    const content = page.footer.showPageNumber
      ? `${cssString(page.footer.text + ' ')} counter(page)`
      : cssString(page.footer.text);
    boxes.push(marginBox('bottom', page.footer.align, content));
  }
  return `@page { size: ${SIZE[page.size]}; margin: ${m.top}mm ${m.right}mm ${m.bottom}mm ${m.left}mm; ${boxes.join(' ')} }`;
}

function styleAttr(decls: string): string {
  return decls ? ` style="${escapeAttr(decls)}"` : '';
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
    case 'image': {
      const width = block.widthPct != null ? `width:${block.widthPct}%;` : '';
      const decls = `${width}${styleDecls(block.style)}`;
      return `<img src="${escapeAttr(block.src)}" alt="${escapeAttr(block.alt)}"${styleAttr(decls)}>`;
    }
    case 'list': {
      const tag = block.ordered ? 'ol' : 'ul';
      const items = block.items.map((it) => `<li>${escapeHtml(it)}</li>`).join('');
      return `<${tag}${styleAttr(styleDecls(block.style))}>${items}</${tag}>`;
    }
    case 'table': {
      const cellBorder = block.style.border
        ? `border:${block.style.border.width}px ${block.style.border.style} ${block.style.border.color};`
        : '';
      const cell = (txt: string, tag: 'td' | 'th') =>
        `<${tag} style="${escapeAttr(`${cellBorder}padding:1mm`)}">${escapeHtml(txt)}</${tag}>`;
      const rowsHtml = block.rows
        .map((row, ri) => {
          const tag: 'td' | 'th' = block.headerRow && ri === 0 ? 'th' : 'td';
          return `<tr>${row.map((c) => cell(c, tag)).join('')}</tr>`;
        })
        .join('');
      return `<table style="${escapeAttr(`border-collapse:collapse;${styleDecls(block.style)}`)}">${rowsHtml}</table>`;
    }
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

export function downloadHtml(doc: HtmlDoc, filename: string): void {
  const blob = new Blob([exportHtml(doc)], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
