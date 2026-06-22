import { describe, it, expect } from 'vitest';
import { formatRelativeTime } from './format';

const now = 1_000_000_000_000;

describe('formatRelativeTime', () => {
  it('shows "gerade eben" within a minute', () => {
    expect(formatRelativeTime(now - 30_000, now)).toBe('gerade eben');
  });
  it('shows minutes', () => {
    expect(formatRelativeTime(now - 5 * 60_000, now)).toBe('vor 5 Min.');
  });
  it('shows hours', () => {
    expect(formatRelativeTime(now - 3 * 3_600_000, now)).toBe('vor 3 Std.');
  });
  it('shows days', () => {
    expect(formatRelativeTime(now - 2 * 86_400_000, now)).toBe('vor 2 Tg.');
  });
});
