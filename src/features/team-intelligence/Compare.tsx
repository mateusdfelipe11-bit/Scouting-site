import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { eventYear } from '@/core/services/epa.ts';
import type { Team } from '@/core/domain/types.ts';
import { EventSelect, resolveEventId, useEvents } from '@/features/live-scouting/EventSelect.tsx';
import { useServices } from '@/shared/lib/services.ts';
import { BarChart } from '@/shared/ui/BarChart.tsx';
import { Card } from '@/shared/ui/Card.tsx';
import { num } from '@/shared/ui/format.ts';
import { ErrorText } from '@/shared/ui/Notice.tsx';
import { SECONDARY } from '@/shared/ui/styles.ts';

const MAX = 4;

/**
 * Comparação lado a lado. Cada fonte tem o próprio gráfico e a própria tabela:
 * observação dos scouts e EPA nunca dividem eixo, e o placar da aliança não aparece como da equipe.
 */
export function Compare({ teams }: { teams: Team[] }) {
  const { intelligence } = useServices();
  const events = useEvents();
  const [eventChoice, setEventChoice] = useState<string>();
  const eventId = resolveEventId(events.data, eventChoice);
  const [picked, setPicked] = useState<string[]>([]);
  const year = eventYear(events.data?.find((e) => e.id === eventId));
  const profiles = useQuery({
    queryKey: ['intel', 'compare', eventId, year, picked],
    queryFn: () => Promise.all(picked.map((id) => intelligence.getTeamProfile(id, eventId || undefined, year))),
    enabled: picked.length >= 2 && eventId !== '',
  });
  const toggle = (id: string) =>
    setPicked((now) => (now.includes(id) ? now.filter((x) => x !== id) : now.length < MAX ? [...now, id] : now));

  return (
    <Card title="Comparar equipes">
      <p className="mb-2 text-sm text-muted">Escolha de 2 a {MAX} equipes. Nada é ordenado nem recomendado: a decisão é do Drive Team.</p>
      {events.data && eventId && <EventSelect value={eventId} onChange={setEventChoice} />}
      <ul className="mt-3 flex flex-wrap gap-2" aria-label="Equipes para comparar">
        {teams.map((t) => (
          <li key={t.id}>
            <button
              type="button"
              aria-pressed={picked.includes(t.id)}
              className={`${SECONDARY} min-h-11 tabular-nums ${picked.includes(t.id) ? 'border-brand bg-brand/15' : ''}`}
              onClick={() => toggle(t.id)}
            >
              {t.number}
            </button>
          </li>
        ))}
      </ul>
      <ErrorText error={profiles.error} />
      {picked.length === 1 && <p className="mt-2 text-sm text-muted">Escolha mais uma equipe.</p>}
      {profiles.data && (
        <div className="mt-4 space-y-5">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm tabular-nums">
              <thead className="text-xs text-muted">
                <tr>
                  <th className="text-left font-normal">Equipe</th>
                  <th className="font-normal">Observado: média</th>
                  <th className="font-normal">Desvio</th>
                  <th className="font-normal">Partidas</th>
                  <th className="font-normal">EPA (estimativa)</th>
                  <th className="font-normal">Pit</th>
                </tr>
              </thead>
              <tbody>
                {profiles.data.map((p) => (
                  <tr key={p.team.id} className="border-t border-line">
                    <th className="py-1 text-left font-medium">{p.team.number}</th>
                    <td>{num(p.observed.total?.mean)}</td>
                    <td>{num(p.observed.total?.deviation)}</td>
                    <td>{p.observed.total?.count ?? 0}</td>
                    <td>{num(p.epa?.total)}</td>
                    <td>{p.pit ? 'sim' : 'sem ficha'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <BarChart
            title="Média de pontos OBSERVADA pelos scouts"
            bars={profiles.data.map((p) => ({ label: `${p.team.number}`, value: p.observed.total?.mean }))}
          />
          <BarChart
            title="EPA total (ESTIMATIVA do Statbotics, outra escala)"
            tone="gold"
            unit="EPA"
            bars={profiles.data.map((p) => ({ label: `${p.team.number}`, value: p.epa?.total }))}
          />
          <p className="text-xs text-muted">
            Médias observadas dependem do número de partidas e de scouts. EPA só aparece se este aparelho já consultou a equipe. “—” significa sem dado, não zero.
          </p>
        </div>
      )}
    </Card>
  );
}
