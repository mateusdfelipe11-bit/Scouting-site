import type { TeamProfile } from '@/core/services/intelligence.ts';
import { SMALL_SAMPLE, type Summary } from '@/core/services/stats.ts';
import { matchName } from '@/features/live-scouting/format.ts';
import { BarChart, RangeBar } from '@/shared/ui/BarChart.tsx';
import { Card } from '@/shared/ui/Card.tsx';
import { num } from '@/shared/ui/format.ts';

function SummaryTable({ rows }: { rows: [string, Summary | undefined][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-right text-sm tabular-nums">
        <thead className="text-xs text-muted">
          <tr>
            <th className="text-left font-normal">Pontos</th>
            <th className="font-normal">Média</th>
            <th className="font-normal">Mín.</th>
            <th className="font-normal">Máx.</th>
            <th className="font-normal">Desvio</th>
            <th className="font-normal">Partidas</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, s]) => (
            <tr key={label} className="border-t border-line">
              <th className="py-1 text-left font-medium">{label}</th>
              <td>{num(s?.mean)}</td>
              <td>{num(s?.min)}</td>
              <td>{num(s?.max)}</td>
              <td>{num(s?.deviation)}</td>
              <td>{s?.count ?? 0}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Statistics({ profile }: { profile: TeamProfile }) {
  const { observed, allianceScores, pendingMatches, event } = profile;
  const count = observed.total?.count ?? 0;
  const sources = (source: 'manual' | 'statbotics') => profile.matches.filter((m) => m.official?.source === source).length;
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">
        Temporada {event?.season ?? '—'} · {event?.name ?? 'sem evento'} · treinos não entram.
      </p>
      <Card title="Contribuição individual OBSERVADA pelos scouts">
        {count > 0 && count < SMALL_SAMPLE && (
          <p className="mb-2 text-sm text-warn">Amostra pequena ({count} partida(s)): não trate como valor definitivo.</p>
        )}
        <SummaryTable
          rows={[
            ['Total', observed.total],
            ['Autônomo', observed.auto],
            ['Teleoperado', observed.teleop],
            ['Endgame', observed.endgame],
          ]}
        />
        {observed.total && observed.total.count > 0 && (
          <div className="mt-4 space-y-3">
            <BarChart
              title="Pontos observados desta equipe, por partida"
              bars={profile.matches.flatMap((m) => (m.observation ? [{ label: `${m.match.number}`, value: m.observation.total }] : []))}
              mean={observed.total.mean}
            />
            <RangeBar label="Consistência: mínimo, média e máximo" min={observed.total.min} mean={observed.total.mean} max={observed.total.max} />
          </div>
        )}
        <p className="mt-2 text-xs text-muted">
          Só sessões encerradas e ações não desfeitas; com várias sessões, vale a mais recente de cada scout. Autônomo,
          teleoperado e endgame exigem configuração de temporada com fases. Desvio menor = mais consistente.
          {pendingMatches > 0 && ` ${pendingMatches} partida(s) com sessão ainda aberta ficaram de fora.`}
        </p>
      </Card>
      <Card title="Placar OFICIAL da aliança">
        <SummaryTable rows={[['Aliança', allianceScores]]} />
        {allianceScores && allianceScores.count > 0 && (
          <div className="mt-4">
            <BarChart
              title="Placar oficial da ALIANÇA, por partida (não é desta equipe)"
              tone="silver"
              bars={profile.matches.flatMap((m) => (m.official ? [{ label: `${m.match.number}`, value: m.official[m.alliance] }] : []))}
              mean={allianceScores.mean}
            />
          </div>
        )}
        <p className="mt-2 text-xs text-muted">
          Soma dos três robôs. Não é a pontuação desta equipe. Origem: {sources('manual')} digitado(s) pela equipe,{' '}
          {sources('statbotics')} do Statbotics.
        </p>
      </Card>
    </div>
  );
}

export function MatchHistory({ profile }: { profile: TeamProfile }) {
  if (!profile.matches.length) return <p className="text-muted">Nenhuma partida desta equipe no evento escolhido.</p>;
  return (
    <ul className="space-y-2">
      {profile.matches.map(({ match, alliance, observation, official }) => (
        <li key={match.id} className="rounded-xl border border-line bg-surface p-3 text-sm">
          <a className="font-semibold underline" href={`#/event-center/${match.eventId}/partida/${match.id}`}>
            {matchName(match)}
          </a>{' '}
          · {alliance === 'red' ? 'vermelha' : 'azul'}
          <p>
            Placar oficial das alianças:{' '}
            {official
              ? `${official.red} × ${official.blue} (vermelha × azul, ${official.source === 'manual' ? 'digitado' : 'Statbotics'})`
              : 'não registrado'}
          </p>
          <p className="text-muted">
            Observado desta equipe: {observation ? `${num(observation.total)} pts (${observation.observers} scout(s))` : 'sem sessão encerrada'}
          </p>
        </li>
      ))}
    </ul>
  );
}
