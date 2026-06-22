import { describe, it, expect, vi } from 'vitest';
import { EditorState } from './state';
import { emptyDoc } from './model';

describe('EditorState', () => {
  it('addBlock appends, selects, notifies and autosaves', () => {
    const save = vi.fn();
    const onChange = vi.fn();
    const state = new EditorState(emptyDoc(), { autosave: save });
    state.subscribe(onChange);
    const b = state.addBlock('paragraph');
    expect(state.doc.blocks).toHaveLength(1);
    expect(state.selection).toEqual({ type: 'block', id: b.id });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith(state.doc);
  });

  it('deleteBlock removes and clears selection', () => {
    const state = new EditorState(emptyDoc());
    const b = state.addBlock('paragraph');
    state.deleteBlock(b.id);
    expect(state.doc.blocks).toHaveLength(0);
    expect(state.selection).toEqual({ type: 'none' });
  });

  it('moveBlock reorders', () => {
    const state = new EditorState(emptyDoc());
    const a = state.addBlock('heading');
    const b = state.addBlock('paragraph');
    state.moveBlock(1, 0);
    expect(state.doc.blocks[0]!.id).toBe(b.id);
    expect(state.doc.blocks[1]!.id).toBe(a.id);
  });

  it('updateStyle merges into the block style', () => {
    const state = new EditorState(emptyDoc());
    const b = state.addBlock('paragraph');
    state.updateStyle(b.id, { fontSize: 14 });
    const blk = state.doc.blocks[0]!;
    expect(blk.type).toBe('paragraph');
    if (blk.type === 'paragraph') expect(blk.style.fontSize).toBe(14);
  });

  it('setText updates content WITHOUT notifying (DOM already reflects)', () => {
    const save = vi.fn();
    const onChange = vi.fn();
    const state = new EditorState(emptyDoc(), { autosave: save });
    const b = state.addBlock('paragraph');
    state.subscribe(onChange);
    onChange.mockClear();
    save.mockClear();
    state.setText(b.id, 'geändert');
    const blk = state.doc.blocks[0]!;
    if (blk.type === 'paragraph') expect(blk.text).toBe('geändert');
    expect(onChange).not.toHaveBeenCalled();
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('updatePage merges page config', () => {
    const state = new EditorState(emptyDoc());
    state.updatePage({ size: 'Letter' });
    expect(state.doc.page.size).toBe('Letter');
  });
});
