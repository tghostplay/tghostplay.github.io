import '../shared/styles/tokens.css';
import '../shared/styles/base.css';
import './latexEditor.css';
import { bootEditorPage } from '../shared/editorPage';
import { renderLatexEditor } from './latexEditor';

void bootEditorPage('latex', renderLatexEditor);
