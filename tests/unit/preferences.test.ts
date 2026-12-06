import { describe, expect, it } from 'vitest';
import { createServices } from '../../src/core/services/createServices.ts';
import { DEFAULT_PREFERENCES, parsePreferences } from '../../src/core/services/preferences.ts';
import { applyAppearance, resolveTheme } from '../../src/shared/lib/appearance.ts';
import { createMemoryStore } from '../memoryStore.ts';

describe('preferências de aparência', () => {
  it('o padrão é tema escuro e animações equilibradas', () => {
    expect(DEFAULT_PREFERENCES.theme).toBe('dark');
    expect(DEFAULT_PREFERENCES.motion).toBe('balanced');
    expect(parsePreferences(undefined)).toEqual(DEFAULT_PREFERENCES);
  });

  it('valor corrompido ou desconhecido volta ao padrão, campo a campo', () => {
    expect(parsePreferences('{nao é json')).toEqual(DEFAULT_PREFERENCES);
    expect(parsePreferences(JSON.stringify({ theme: 'neon', motion: 'subtle' }))).toEqual({
      version: 1,
      theme: 'dark',
      motion: 'subtle',
      activeEventId: '',
    });
  });

  it('salva, relê após reabrir e mescla alterações parciais', async () => {
    const store = createMemoryStore();
    const first = createServices(store).preferences;
    expect(await first.get()).toEqual(DEFAULT_PREFERENCES);
    await first.update({ theme: 'light' });
    await first.update({ motion: 'reduced' });
    const reopened = createServices(store).preferences;
    expect(await reopened.get()).toEqual({ version: 1, theme: 'light', motion: 'reduced', activeEventId: '' });
    // O evento ativo é gravado sem apagar tema e animações.
    await reopened.update({ activeEventId: 'abc' });
    expect(await first.get()).toEqual({ version: 1, theme: 'light', motion: 'reduced', activeEventId: 'abc' });
  });

  it('não entra na exportação de dados nem altera contagens', async () => {
    const services = createServices(createMemoryStore());
    await services.preferences.update({ theme: 'system' });
    expect(JSON.stringify(JSON.parse(await services.exportJson()).data).includes('system')).toBe(false);
  });
});

describe('aplicação no documento', () => {
  it('resolve "seguir dispositivo" pelo tema do sistema', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
  });

  it('grava os atributos lidos pelo CSS, trocando na hora', () => {
    const root = { dataset: {} as Record<string, string | undefined> };
    applyAppearance(root, { theme: 'system', motion: 'cinematic' }, false);
    expect(root.dataset['theme']).toBe('light');
    expect(root.dataset['motion']).toBe('cinematic');
    applyAppearance(root, { theme: 'dark', motion: 'reduced' }, false);
    expect(root.dataset['theme']).toBe('dark');
    expect(root.dataset['motion']).toBe('reduced');
  });
});
