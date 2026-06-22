import { describe, it, expect } from 'vitest';
import { escapeHtml, escapeAttr } from './escape';

describe('escape', () => {
  it('escapeHtml escapes all five characters', () => {
    expect(escapeHtml(`&<>"'`)).toBe('&amp;&lt;&gt;&quot;&#39;');
  });

  it('escapeAttr escapes &, < and "', () => {
    expect(escapeAttr('Müller & "Co" <x>')).toBe('Müller &amp; &quot;Co&quot; &lt;x>');
  });
});
