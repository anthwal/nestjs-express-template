import { FileStore } from './file-store';
import session, { Store } from 'express-session';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

describe('FileStore', () => {
  it('should be defined', () => {
    expect(new FileStore({}, {})).toBeDefined();
  });

  it('should return store instance', async () => {
    const path = mkdtempSync(join(tmpdir(), 'sessions-'));
    try {
      // The real express-session module: session-file-store extends its Store
      const instance = new FileStore(session, {
        path,
        reapInterval: -1,
        logFn: () => undefined,
      });
      expect(await instance.store()).toBeInstanceOf(Store);
    } finally {
      rmSync(path, { recursive: true });
    }
  });
});
