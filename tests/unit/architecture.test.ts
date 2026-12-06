import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = join(process.cwd(), 'src');
const files = (readdirSync(SRC, { recursive: true }) as string[])
  .filter((f) => /\.tsx?$/.test(f))
  .map((f) => ({ path: relative(SRC, join(SRC, f)).split(sep).join('/'), code: readFileSync(join(SRC, f), 'utf8') }));

const offenders = (pattern: RegExp, allowed: (path: string) => boolean) =>
  files.filter((f) => !allowed(f.path) && pattern.test(f.code)).map((f) => f.path);

describe('limites de arquitetura', () => {
  it('só core/db importa o Dexie', () => {
    expect(offenders(/from ['"]dexie/, (p) => p.startsWith('core/db/'))).toEqual([]);
  });

  it('só a composição em app/providers usa core/db', () => {
    expect(
      offenders(/from ['"].*(core\/db|\.\.\/db)\//, (p) => p.startsWith('core/db/') || p === 'app/providers/services.ts'),
    ).toEqual([]);
  });

  it('features, core e shared não importam de app', () => {
    expect(offenders(/from ['"](@\/|(\.\.\/)+)app\//, (p) => p.startsWith('app/'))).toEqual([]);
  });
});
