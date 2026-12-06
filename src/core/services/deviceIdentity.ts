import { uuidv4 } from '../../shared/lib/ids.ts';
import type { MetaStore } from '../repositories/Repository.ts';

export const DEVICE_ID_KEY = 'deviceId';

/**
 * Identificador desta instalação (navegador + origem). Sobrevive a recargas e
 * atualizações; é perdido se o usuário apagar os dados do site.
 * Nunca é substituído por uma importação.
 */
export function getDeviceId(meta: MetaStore): Promise<string> {
  return meta.getOrInsert(DEVICE_ID_KEY, () => uuidv4());
}
