export type FormulaMode = 'inline' | 'display';

export function wrapFormula(latex: string, mode: FormulaMode): string {
  return mode === 'inline' ? `$${latex}$` : `\\[${latex}\\]`;
}

export function stripDelimiters(text: string): { latex: string; mode: FormulaMode | 'raw' } {
  const t = text.trim();
  const pairs: Array<[string, string, FormulaMode]> = [
    ['$$', '$$', 'display'],
    ['\\[', '\\]', 'display'],
    ['\\(', '\\)', 'inline'],
    ['$', '$', 'inline'],
  ];
  for (const [open, close, mode] of pairs) {
    if (t.length >= open.length + close.length && t.startsWith(open) && t.endsWith(close)) {
      return { latex: t.slice(open.length, t.length - close.length).trim(), mode };
    }
  }
  return { latex: t, mode: 'raw' };
}
