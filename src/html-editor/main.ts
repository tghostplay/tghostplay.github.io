import '../shared/styles/tokens.css';
import '../shared/styles/base.css';
import './htmlEditor.css';
import { bootEditorPage } from '../shared/editorPage';
import { renderHtmlEditor } from './htmlEditor';

void bootEditorPage('html', renderHtmlEditor);
