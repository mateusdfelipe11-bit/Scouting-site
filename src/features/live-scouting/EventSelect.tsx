import { useQuery } from '@tanstack/react-query';
import type { ChangeEvent } from 'react';
import type { Event } from '@/core/domain/types.ts';
import { useServices } from '@/shared/lib/services.ts';
import { FIELD } from '@/shared/ui/styles.ts';

export function useEvents() {
  const { liveScouting } = useServices();
  return useQuery({ queryKey: ['live', 'events'], queryFn: () => liveScouting.listEvents() });
}

/** Evento pedido na URL ou, na falta dele, o mais recente. */
export const resolveEventId = (events: Event[] | undefined, requested: string | undefined) =>
  events?.find((e) => e.id === requested)?.id ?? events?.[0]?.id ?? '';

export function EventSelect({ value, onChange }: { value: string; onChange: (eventId: string) => void }) {
  const events = useEvents();
  return (
    <label className="block text-sm">
      Evento
      <select className={FIELD} value={value} onChange={(e: ChangeEvent<HTMLSelectElement>) => onChange(e.target.value)}>
        {events.data?.map((event) => (
          <option key={event.id} value={event.id}>
            {event.name} ({event.season})
          </option>
        ))}
      </select>
    </label>
  );
}
