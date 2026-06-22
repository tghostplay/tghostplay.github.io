import { describe, it, expect } from 'vitest';
import { renderBlockEditor } from './blocks';
import { EditorState } from './state';
import { emptyDoc } from './model';

describe('renderBlockEditor', () => {
  it('renders an editable paragraph and writes edits back to state', () => {
    const state = new EditorState(emptyDoc());
    const b = state.addBlock('paragraph');
    const el = renderBlockEditor(state.doc.blocks[0]!, state);
    expect(el.tagName).toBe('P');
    expect(el.getAttribute('contenteditable')).toBe('true');
    el.textContent = 'neu';
    el.dispatchEvent(new Event('input'));
    const blk = state.doc.blocks[0]!;
    if (blk.type === 'paragraph') expect(blk.text).toBe('neu');
    void b;
  });

  it('renders a placeholder for an image without src', () => {
    const state = new EditorState(emptyDoc());
    state.addBlock('image');
    const el = renderBlockEditor(state.doc.blocks[0]!, state);
    expect(el.className).toContain('block-image-empty');
  });

  it('renders a table with a header row first', () => {
    const state = new EditorState(emptyDoc());
    state.addBlock('table');
    const el = renderBlockEditor(state.doc.blocks[0]!, state);
    expect(el.tagName).toBe('TABLE');
    expect(el.querySelector('th')).toBeTruthy();
  });
});
