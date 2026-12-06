import { describe, expect, it } from 'vitest';
import { isUuidV7, uuidv7 } from '../../src/shared/lib/uuidv7.ts';

describe('uuidv7', () => {
  it('segue o formato (versão 7, variante RFC)', () => {
    expect(isUuidV7(uuidv7())).toBe(true);
    expect(isUuidV7('550e8400-e29b-41d4-a716-446655440000')).toBe(false);
  });

  it('é único e crescente, inclusive no mesmo milissegundo', () => {
    const now = Date.now() + 10_000;
    const ids = Array.from({ length: 5000 }, () => uuidv7(now));
    expect(new Set(ids).size).toBe(ids.length);
    expect([...ids].sort()).toEqual(ids);
  });

  it('codifica o timestamp nos 48 primeiros bits', () => {
    const now = Date.now() + 60_000;
    expect(parseInt(uuidv7(now).replace(/-/g, '').slice(0, 12), 16)).toBe(now);
  });
});
