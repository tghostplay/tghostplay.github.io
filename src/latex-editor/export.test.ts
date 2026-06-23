import { describe, it, expect, vi } from 'vitest';
import { downloadTex } from './export';

describe('downloadTex', () => {
  it('builds a .tex blob with the source and triggers a download', async () => {
    let captured: Blob | null = null;
    const create = vi.spyOn(URL, 'createObjectURL').mockImplementation((b) => {
      captured = b as Blob;
      return 'blob:x';
    });
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    downloadTex('\\documentclass{article}', 'doc.tex');

    expect(captured).toBeTruthy();
    expect(await captured!.text()).toBe('\\documentclass{article}');
    expect(click).toHaveBeenCalled();

    create.mockRestore();
    revoke.mockRestore();
    click.mockRestore();
  });
});
