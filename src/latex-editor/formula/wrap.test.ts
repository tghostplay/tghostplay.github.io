import { describe, it, expect } from 'vitest';
import { wrapFormula, stripDelimiters } from './wrap';

describe('wrapFormula', () => {
  it('wraps inline with $…$', () => {
    expect(wrapFormula('a+b', 'inline')).toBe('$a+b$');
  });
  it('wraps display with \\[…\\]', () => {
    expect(wrapFormula('a+b', 'display')).toBe('\\[a+b\\]');
  });
});

describe('stripDelimiters', () => {
  it('strips inline $…$', () => {
    expect(stripDelimiters('$x^2$')).toEqual({ latex: 'x^2', mode: 'inline' });
  });
  it('strips display \\[…\\]', () => {
    expect(stripDelimiters('\\[x^2\\]')).toEqual({ latex: 'x^2', mode: 'display' });
  });
  it('strips $$…$$ as display', () => {
    expect(stripDelimiters('$$x$$')).toEqual({ latex: 'x', mode: 'display' });
  });
  it('strips inline \\(…\\)', () => {
    expect(stripDelimiters('\\(y\\)')).toEqual({ latex: 'y', mode: 'inline' });
  });
  it('returns raw when there are no delimiters', () => {
    expect(stripDelimiters('z')).toEqual({ latex: 'z', mode: 'raw' });
  });
  it('trims whitespace inside the delimiters', () => {
    expect(stripDelimiters('$ x^2 $')).toEqual({ latex: 'x^2', mode: 'inline' });
  });
});
