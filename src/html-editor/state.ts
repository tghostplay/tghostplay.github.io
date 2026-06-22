import type { Block, BlockStyle, BlockType, HtmlDoc, PageConfig } from './model';
import { createBlock } from './model';

export type Selection =
  | { type: 'none' }
  | { type: 'block'; id: string }
  | { type: 'page' };

export interface EditorStateOptions {
  autosave?: (doc: HtmlDoc) => void;
}

export class EditorState {
  private _doc: HtmlDoc;
  private _selection: Selection = { type: 'none' };
  private subscribers = new Set<() => void>();
  private autosave?: (doc: HtmlDoc) => void;

  constructor(doc: HtmlDoc, opts: EditorStateOptions = {}) {
    this._doc = doc;
    this.autosave = opts.autosave;
  }

  get doc(): HtmlDoc {
    return this._doc;
  }

  get selection(): Selection {
    return this._selection;
  }

  subscribe(fn: () => void): () => void {
    this.subscribers.add(fn);
    return () => {
      this.subscribers.delete(fn);
    };
  }

  private notify(): void {
    for (const fn of this.subscribers) fn();
  }

  private saved(): void {
    this.autosave?.(this._doc);
  }

  addBlock(type: BlockType, atIndex?: number): Block {
    const block = createBlock(type);
    const i = atIndex ?? this._doc.blocks.length;
    this._doc.blocks.splice(i, 0, block);
    this._selection = { type: 'block', id: block.id };
    this.saved();
    this.notify();
    return block;
  }

  deleteBlock(id: string): void {
    this._doc.blocks = this._doc.blocks.filter((b) => b.id !== id);
    if (this._selection.type === 'block' && this._selection.id === id) {
      this._selection = { type: 'none' };
    }
    this.saved();
    this.notify();
  }

  duplicateBlock(id: string): void {
    const i = this._doc.blocks.findIndex((b) => b.id === id);
    if (i < 0) return;
    const copy: Block = { ...structuredClone(this._doc.blocks[i]!), id: crypto.randomUUID() };
    this._doc.blocks.splice(i + 1, 0, copy);
    this.saved();
    this.notify();
  }

  moveBlock(fromIndex: number, toIndex: number): void {
    const blocks = this._doc.blocks;
    if (fromIndex < 0 || fromIndex >= blocks.length) return;
    if (toIndex < 0 || toIndex >= blocks.length) return;
    const [moved] = blocks.splice(fromIndex, 1);
    blocks.splice(toIndex, 0, moved!);
    this.saved();
    this.notify();
  }

  updateBlock(id: string, patch: Record<string, unknown>): void {
    const b = this._doc.blocks.find((x) => x.id === id);
    if (!b) return;
    const safe = { ...patch };
    delete safe.id;
    delete safe.type;
    Object.assign(b, safe);
    this.saved();
    this.notify();
  }

  updateStyle(id: string, patch: Partial<BlockStyle>): void {
    const b = this._doc.blocks.find((x) => x.id === id);
    if (!b || !('style' in b)) return;
    b.style = { ...b.style, ...patch };
    this.saved();
    this.notify();
  }

  updatePage(patch: Partial<PageConfig>): void {
    this._doc.page = { ...this._doc.page, ...patch };
    this.saved();
    this.notify();
  }

  select(id: string): void {
    this._selection = { type: 'block', id };
    this.notify();
  }

  selectPage(): void {
    this._selection = { type: 'page' };
    this.notify();
  }

  clearSelection(): void {
    this._selection = { type: 'none' };
    this.notify();
  }

  setText(id: string, text: string): void {
    const b = this._doc.blocks.find((x) => x.id === id);
    if (!b || !('text' in b)) return;
    b.text = text;
    this.saved();
  }

  setCell(id: string, r: number, c: number, text: string): void {
    const b = this._doc.blocks.find((x) => x.id === id);
    if (!b || b.type !== 'table') return;
    const row = b.rows[r];
    if (row && c >= 0 && c < row.length) {
      row[c] = text;
      this.saved();
    }
  }

  setItem(id: string, i: number, text: string): void {
    const b = this._doc.blocks.find((x) => x.id === id);
    if (!b || b.type !== 'list') return;
    if (i >= 0 && i < b.items.length) {
      b.items[i] = text;
      this.saved();
    }
  }
}
