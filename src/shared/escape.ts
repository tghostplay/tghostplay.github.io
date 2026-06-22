export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
}

// Nur für Werte in doppelt-quotierten HTML-Attributen (`attr="..."`).
// `>` und `'` sind dort inert und werden bewusst nicht escaped.
// Für einfach-quotierte Attribute oder Element-Inhalt stattdessen escapeHtml verwenden.
export function escapeAttr(s: string): string {
  return s.replace(/[&<"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '"': '&quot;' })[c]!);
}
