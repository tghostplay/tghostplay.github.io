import '../shared/styles/tokens.css';
import '../shared/styles/base.css';
import { bootEditorPage } from '../shared/editorPage';
import { placeholderRenderer } from '../shared/placeholderEditor';

void bootEditorPage('latex', placeholderRenderer);
