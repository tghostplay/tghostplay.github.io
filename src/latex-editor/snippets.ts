export interface Snippet {
  id: string;
  label: string;
  code: string;
}

export const LATEX_SNIPPETS: Snippet[] = [
  {
    id: 'document',
    label: 'Dokumentgerüst',
    code: '\\documentclass{article}\n\\begin{document}\n\n\\end{document}\n',
  },
  { id: 'section', label: 'Abschnitt', code: '\\section{}\n' },
  { id: 'subsection', label: 'Unterabschnitt', code: '\\subsection{}\n' },
  {
    id: 'itemize',
    label: 'Liste',
    code: '\\begin{itemize}\n  \\item \n\\end{itemize}\n',
  },
  {
    id: 'tabular',
    label: 'Tabelle',
    code: '\\begin{tabular}{ll}\n  a & b \\\\\n  c & d \\\\\n\\end{tabular}\n',
  },
  {
    id: 'figure',
    label: 'Abbildung',
    code: '\\begin{figure}[h]\n  \\centering\n  \\includegraphics{}\n  \\caption{}\n\\end{figure}\n',
  },
  { id: 'quote', label: 'Zitat', code: '\\begin{quote}\n\n\\end{quote}\n' },
  {
    id: 'equation',
    label: 'Formel (equation)',
    code: '\\begin{equation}\n  \n\\end{equation}\n',
  },
  {
    id: 'align',
    label: 'Formeln (align)',
    code: '\\begin{align}\n  \n\\end{align}\n',
  },
  {
    id: 'matrix',
    label: 'Matrix',
    code: '\\begin{pmatrix}\n  a & b \\\\\n  c & d\n\\end{pmatrix}\n',
  },
  { id: 'ref', label: 'Referenz (\\ref)', code: '\\ref{}' },
  { id: 'cite', label: 'Zitat (\\cite)', code: '\\cite{}' },
];
