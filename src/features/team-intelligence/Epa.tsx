import { STATBOTICS_URL } from '@/core/external/statbotics.ts';
import type { TeamProfile } from '@/core/services/intelligence.ts';
import { BarChart } from '@/shared/ui/BarChart.tsx';
import { Card } from '@/shared/ui/Card.tsx';
import { dateTime, num } from '@/shared/ui/format.ts';
import { EpaRefresh } from './EpaRefresh.tsx';

export function Epa({ profile, year }: { profile: TeamProfile; year: number }) {
  const { snapshot, epa, team } = profile;
  return (
    <div className="space-y-3">
      <Card title={`EPA ${year} — ESTIMATIVA do Statbotics`}>
        <EpaRefresh teams={[team]} year={year} />
        {!snapshot && <p className="mt-2 text-sm text-muted">Indisponível: este aparelho ainda não consultou esta equipe nesta temporada.</p>}
        {snapshot && (
          <>
            <p className="mt-2 text-xs text-muted">
              Consultado em {dateTime(snapshot.fetchedAt)}. A API não informa quando o valor foi calculado.
            </p>
            {!epa && <p className="mt-2 text-sm">O Statbotics não tem dados desta equipe em {year}.</p>}
          </>
        )}
        {epa && (
          <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(
              [
                ['Geral', epa.total],
                ['Autônomo', epa.auto],
                ['Teleoperado', epa.teleop],
                ['Endgame', epa.endgame],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="rounded-lg border border-line p-2">
                <dt className="text-xs text-muted">{label}</dt>
                <dd className="text-2xl tabular-nums">{num(value)}</dd>
              </div>
            ))}
          </dl>
        )}
        {epa && (
          <div className="mt-4">
            <BarChart
              title="EPA por fase (estimativa, não é placar)"
              tone="gold"
              unit="EPA"
              bars={[
                { label: 'Auto', value: epa.auto },
                { label: 'Teleop', value: epa.teleop },
                { label: 'Endgame', value: epa.endgame },
              ]}
            />
          </div>
        )}
        <p className="mt-3 text-xs text-muted">
          EPA é uma medida estatística de contribuição esperada; não é placar de partida. Fonte:{' '}
          <a className="underline" href="https://www.statbotics.io" target="_blank" rel="noreferrer">
            statbotics.io
          </a>{' '}
          ({STATBOTICS_URL}).
        </p>
      </Card>
      {snapshot && snapshot.seasons.length > 0 && (
        <Card title="Evolução por temporada">
          <table className="w-full text-right text-sm tabular-nums">
            <thead className="text-xs text-muted">
              <tr>
                <th className="text-left font-normal">Ano</th>
                <th className="font-normal">EPA</th>
                <th className="font-normal">Início</th>
                <th className="font-normal">Máximo</th>
              </tr>
            </thead>
            <tbody>
              {snapshot.seasons.map((s) => (
                <tr key={s.year} className="border-t border-line">
                  <th className="py-1 text-left font-medium">{s.year}</th>
                  <td>{num(s.total)}</td>
                  <td>{num(s.start)}</td>
                  <td>{num(s.max)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-muted">Jogos diferentes têm escalas de pontos diferentes: compare anos com cautela.</p>
        </Card>
      )}
    </div>
  );
}
