import { EditorView, basicSetup } from 'codemirror';
import { EditorState } from '@codemirror/state';
import { StreamLanguage } from '@codemirror/language';
import { stex } from '@codemirror/legacy-modes/mode/stex';

export interface CodeEditor {
  getSource(): string;
  setSource(text: string): void;
  insertAtCursor(text: string): void;
  replaceSelection(text: string): void;
  getSelection(): string;
  focus(): void;
  destroy(): void;
}

export function createEditor(
  parent: HTMLElement,
  initial: string,
  onChange: (source: string) => void,
): CodeEditor {
  const view = new EditorView({
    parent,
    state: EditorState.create({
      doc: initial,
      extensions: [
        basicSetup,
        StreamLanguage.define(stex),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) onChange(view.state.doc.toString());
        }),
      ],
    }),
  });

  return {
    getSource: () => view.state.doc.toString(),
    setSource: (text) =>
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } }),
    insertAtCursor: (text) => {
      const pos = view.state.selection.main.head;
      view.dispatch({
        changes: { from: pos, insert: text },
        selection: { anchor: pos + text.length },
      });
    },
    replaceSelection: (text) => view.dispatch(view.state.replaceSelection(text)),
    getSelection: () => {
      const range = view.state.selection.main;
      return view.state.sliceDoc(range.from, range.to);
    },
    focus: () => view.focus(),
    destroy: () => view.destroy(),
  };
}
