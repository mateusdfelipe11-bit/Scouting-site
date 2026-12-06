/**
 * PENDENTE: sincronização remota (Supabase) não implementada.
 *
 * Este é o ponto de extensão. A interface não envia nem recebe nada, e a tela
 * informa que a sincronização não está configurada.
 *
 * Base já disponível para um adaptador futuro: ids UUIDv7, `updatedAt` sempre
 * crescente, `deviceId` nos relatórios e registros, desfazer/cancelar sem
 * exclusão física e mesclagem idempotente (ver services/backup.ts).
 */
export type SyncStatus = { state: 'not-configured' };

export interface SyncGateway {
  status(): SyncStatus;
}

export const notConfiguredSync: SyncGateway = {
  status: () => ({ state: 'not-configured' }),
};
