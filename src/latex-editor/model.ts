export interface LatexDoc {
  docVersion: 1;
  source: string;
}

const DEFAULT_SOURCE = `\\documentclass{article}

\\begin{document}

\\end{document}
`;

export function emptyDoc(): LatexDoc {
  return { docVersion: 1, source: DEFAULT_SOURCE };
}

export function isLatexDoc(v: unknown): v is LatexDoc {
  if (typeof v !== 'object' || v === null) return false;
  const d = v as Record<string, unknown>;
  return d.docVersion === 1 && typeof d.source === 'string';
}

export function loadSource(data: unknown): string {
  if (isLatexDoc(data)) return data.source;
  if (typeof data === 'string' && data.length > 0) return data;
  return DEFAULT_SOURCE;
}
