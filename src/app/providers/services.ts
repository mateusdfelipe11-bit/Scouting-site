/**
 * Raiz de composição: único lugar fora de core/db que conhece o Dexie.
 * A interface usa somente o contrato `Services`.
 */
import { createDexieStore } from '@/core/db/createDexieStore.ts';
import { createSbssDatabase } from '@/core/db/SbssDatabase.ts';
import type { Services } from '@/core/services/Services.ts';
import { createServices } from '@/core/services/createServices.ts';

export function createAppServices(): Services {
  return createServices(createDexieStore(createSbssDatabase()));
}
