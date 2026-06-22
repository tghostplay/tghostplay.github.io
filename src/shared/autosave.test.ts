import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('./storage', () => ({ saveProject: vi.fn().mockResolvedValue(undefined) }));

import { saveProject } from './storage';
import { createAutosaver } from './autosave';

describe('autosave', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('debounces and saves the latest value after the delay', () => {
    const a = createAutosaver('p1', 500);
    a.schedule('x');
    a.schedule('y');
    expect(saveProject).not.toHaveBeenCalled();
    vi.advanceTimersByTime(500);
    expect(saveProject).toHaveBeenCalledTimes(1);
    expect(saveProject).toHaveBeenCalledWith('p1', 'y');
  });

  it('flush saves the pending value immediately', async () => {
    const a = createAutosaver('p1', 500);
    a.schedule('z');
    await a.flush();
    expect(saveProject).toHaveBeenCalledWith('p1', 'z');
    expect(saveProject).toHaveBeenCalledTimes(1);
  });

  it('flush without pending changes does nothing', async () => {
    const a = createAutosaver('p1', 500);
    await a.flush();
    expect(saveProject).not.toHaveBeenCalled();
  });
});
