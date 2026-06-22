import { describe, it, expect } from 'vitest';

describe('toolchain', () => {
  it('runs vitest with a dom + indexeddb environment', () => {
    expect(typeof document).toBe('object');
    expect(typeof indexedDB).toBe('object');
    expect(typeof localStorage).toBe('object');
  });
});
