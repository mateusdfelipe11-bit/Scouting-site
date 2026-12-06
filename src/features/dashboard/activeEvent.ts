import type { Event } from '@/core/domain/types.ts';
import { isDemoId } from '@/core/services/demoData.ts';

/**
 * Evento do painel: o escolhido pela pessoa (se ainda existir); senão o evento
 * real mais recente; senão o mais recente de todos (a lista vem do mais novo).
 */
export function resolveActiveEvent(events: Event[] | undefined, chosenId: string | undefined): Event | undefined {
  if (!events?.length) return undefined;
  return events.find((e) => e.id === chosenId) ?? events.find((e) => !isDemoId(e.id)) ?? events[0];
}
