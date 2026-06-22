export type Align = 'left' | 'center' | 'right' | 'justify';

export interface BlockStyle {
  fontSize?: number; // pt
  color?: string; // hex
  align?: Align;
  marginTop?: number; // mm
  marginBottom?: number; // mm
  padding?: number; // mm
  border?: { width: number; style: 'solid' | 'dashed'; color: string };
}

export interface PageConfig {
  size: 'A4' | 'Letter' | 'A5';
  margin: { top: number; right: number; bottom: number; left: number }; // mm
  header?: { text: string; align: 'left' | 'center' | 'right' };
  footer?: { text: string; align: 'left' | 'center' | 'right'; showPageNumber: boolean };
}

export type Block =
  | { id: string; type: 'heading'; level: 1 | 2 | 3 | 4; text: string; style: BlockStyle }
  | { id: string; type: 'paragraph'; text: string; style: BlockStyle }
  | { id: string; type: 'image'; src: string; alt: string; widthPct?: number; style: BlockStyle }
  | { id: string; type: 'table'; rows: string[][]; headerRow: boolean; style: BlockStyle }
  | { id: string; type: 'list'; ordered: boolean; items: string[]; style: BlockStyle }
  | { id: string; type: 'divider'; style: BlockStyle }
  | { id: string; type: 'spacer'; height: number }
  | { id: string; type: 'pagebreak' };

export type BlockType = Block['type'];

export interface HtmlDoc {
  docVersion: 1;
  page: PageConfig;
  blocks: Block[];
}

export function createBlock(type: BlockType): Block {
  const id = crypto.randomUUID();
  const style: BlockStyle = {};
  switch (type) {
    case 'heading':
      return { id, type, level: 2, text: 'Überschrift', style };
    case 'paragraph':
      return { id, type, text: 'Neuer Absatz.', style };
    case 'image':
      return { id, type, src: '', alt: '', style };
    case 'table':
      return { id, type, rows: [['', ''], ['', '']], headerRow: true, style };
    case 'list':
      return { id, type, ordered: false, items: ['Eintrag'], style };
    case 'divider':
      return { id, type, style };
    case 'spacer':
      return { id, type, height: 10 };
    case 'pagebreak':
      return { id, type };
  }
}

export function emptyDoc(): HtmlDoc {
  return {
    docVersion: 1,
    page: { size: 'A4', margin: { top: 20, right: 20, bottom: 20, left: 20 } },
    blocks: [],
  };
}

export function isHtmlDoc(v: unknown): v is HtmlDoc {
  if (typeof v !== 'object' || v === null) return false;
  const d = v as Record<string, unknown>;
  return (
    d.docVersion === 1 &&
    typeof d.page === 'object' &&
    d.page !== null &&
    Array.isArray(d.blocks)
  );
}

export function styleDecls(style: BlockStyle | undefined): string {
  if (!style) return '';
  const d: string[] = [];
  if (style.fontSize != null) d.push(`font-size:${style.fontSize}pt`);
  if (style.color) d.push(`color:${style.color}`);
  if (style.align) d.push(`text-align:${style.align}`);
  if (style.marginTop != null) d.push(`margin-top:${style.marginTop}mm`);
  if (style.marginBottom != null) d.push(`margin-bottom:${style.marginBottom}mm`);
  if (style.padding != null) d.push(`padding:${style.padding}mm`);
  if (style.border) d.push(`border:${style.border.width}px ${style.border.style} ${style.border.color}`);
  return d.join(';');
}
