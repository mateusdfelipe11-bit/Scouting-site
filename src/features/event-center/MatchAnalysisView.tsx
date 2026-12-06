import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ChangeEvent } from 'react';
import type { MatchAnalysis } from '@/core/services/intelligence.ts';
import { INCIDENT_LABEL } from '@/features/team-intelligence/Reliability.tsx';
import { EpaRefresh } from '@/features/team-intelligence/EpaRefresh.tsx';
import { matchName } from '@/features/live-scouting/format.ts';
import { useServices } from '@/shared/lib/services.ts';
import { Card } from '@/shared/ui/Card.tsx';
import { num } from '@/shared/ui/format.ts';
import { DemoNotice, ErrorText } from '@/shared/ui/Notice.tsx';
import { FIELD, PRIMARY } from '@/shared/ui/styles.ts';
import { isDemoId } from '@/core/services/demoData.ts';
import { Loading } from '@/shared/ui/Loading.tsx';

export function MatchAnalysisView({ matchId }: { matchId: string }) {
  const { intelligence } = useServices();
  const query = useQuery({ queryKey: ['intel', 'analysis', matchId], queryFn: () => intelligence.getMatchAnalysis(matchId) });
  if (query.error) return <ErrorText error={query.error} />;
  if (!query.data) return <Loading />;
  const { event, match, official, sb, teams, year, manual } = query.data;

  return (
    <div className="space-y-3">
      <a href={`#/event-center/${event.id}`} className="text-sm text-muted underline">
        ← {event.name}
      </a>
      <h2 className="text-xl font-bold">{matchName(match)}</h2>
      {isDemoId(match.id) && <DemoNotice>Partida fictícia.</DemoNotice>}
      <Card title="Resultado OFICIAL (alianças)">
        {official ? (
          <p className="text-2xl font-bold tabular-nums">
            Vermelha {official.red} × {official.blue} Azul
            <span className="block text-xs font-normal text-muted">
              Fonte: {official.source === 'manual' ? 'digitado pela equipe' : 'Statbotics (origem: The Blue Alliance)'}
              {official.redAuto !== undefined && ` · auto ${official.redAuto} × ${num(official.blueAuto)}`}
              {official.redTeleop !== undefined && ` · teleop ${official.redTeleop} × ${num(official.blueTeleop)}`}
            </span>
          </p>
        ) : (
          <p className="text-muted">Não registrado.</p>
        )}
      </Card>
      <Prediction analysis={query.data} />
      <Card title="Por equipe">
        <ul className="divide-y divide-line text-sm">
          {teams.map(({ team, alliance, preEpa, postEpa, observation, incidents }) => (
            <li key={team.id} className="py-2">
              <a className="font-bold underline" href={`#/team-intelligence/${team.id}`}>
                {team.number}
              </a>{' '}
              · {alliance === 'red' ? 'vermelha' : 'azul'}
              <p>
                EPA antes: {num(preEpa)} · depois: {num(postEpa)} <span className="text-muted">(estimativa)</span>
              </p>
              <p>
                Observado pelos scouts:{' '}
                {observation
                  ? `${num(observation.total)} pts · auto ${num(observation.auto)} · teleop ${num(observation.teleop)} · endgame ${num(observation.endgame)}`
                  : 'sem sessão encerrada'}
              </p>
              {incidents.map((i) => (
                <p key={i.id} className="text-warn">
                  {INCIDENT_LABEL[i.category]}: {i.description}
                </p>
              ))}
            </li>
          ))}
        </ul>
        {year !== undefined && (
          <div className="mt-3">
            <EpaRefresh teams={teams.map((t) => t.team)} year={year} />
          </div>
        )}
        {!sb && (
          <p className="mt-2 text-xs text-muted">
            Previsão e EPA por partida exigem o código do evento (TBA), uma qualificatória com as mesmas equipes e a consulta ao
            Statbotics.
          </p>
        )}
      </Card>
      <ResultForm key={manual?.updatedAt ?? 'novo'} analysis={query.data} />
    </div>
  );
}

function Prediction({ analysis: { sb, official } }: { analysis: MatchAnalysis }) {
  const red = sb?.red.predictedScore;
  const blue = sb?.blue.predictedScore;
  return (
    <Card title="Expectativa — PREVISÃO do Statbotics">
      {red === undefined || blue === undefined ? (
        <p className="text-muted">Indisponível.</p>
      ) : (
        <>
          <p className="tabular-nums">
            Vermelha {num(red)} × {num(blue)} Azul
            {sb?.redWinProbability !== undefined && ` · chance da vermelha: ${num(sb.redWinProbability * 100, 0)}%`}
          </p>
          <p className="mt-1 text-sm text-muted">
            {official
              ? `Diferença do oficial para o previsto: vermelha ${num(official.red - red)}, azul ${num(official.blue - blue)}.`
              : 'Previsão não é resultado confirmado.'}
          </p>
        </>
      )}
    </Card>
  );
}

const RESULT_FIELDS = [
  ['redScore', 'Vermelha — total', true],
  ['blueScore', 'Azul — total', true],
  ['redAuto', 'Vermelha — auto', false],
  ['blueAuto', 'Azul — auto', false],
  ['redTeleop', 'Vermelha — teleop', false],
  ['blueTeleop', 'Azul — teleop', false],
] as const;

function ResultForm({ analysis: { match, manual } }: { analysis: MatchAnalysis }) {
  const { overview } = useServices();
  const queryClient = useQueryClient();
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(RESULT_FIELDS.map(([key]) => [key, manual?.[key]?.toString() ?? ''])),
  );
  const saving = useMutation({
    mutationFn: () => {
      const filled = RESULT_FIELDS.flatMap(([key]) => (values[key] ? [[key, Number(values[key])] as const] : []));
      const input = Object.fromEntries(filled) as unknown as Parameters<typeof overview.saveResult>[1];
      return overview.saveResult(match.id, input);
    },
    onSuccess: () => queryClient.invalidateQueries(),
  });
  return (
    <Card title={manual ? 'Corrigir resultado oficial' : 'Registrar resultado oficial'}>
      <form
        className="grid grid-cols-2 gap-2"
        onSubmit={(e: { preventDefault(): void }) => {
          e.preventDefault();
          saving.mutate();
        }}
      >
        {RESULT_FIELDS.map(([key, label, required]) => (
          <label key={key} className="block text-sm">
            {label}
            <input
              className={FIELD}
              type="number"
              min={0}
              step={1}
              required={required}
              value={values[key] ?? ''}
              onChange={(e: ChangeEvent<HTMLInputElement>) => setValues({ ...values, [key]: e.target.value })}
            />
          </label>
        ))}
        <button type="submit" className={`${PRIMARY} col-span-2`} disabled={saving.isPending}>
          Salvar placar das alianças
        </button>
      </form>
      <p className="mt-1 text-xs text-muted">Digite só o placar publicado pelo evento.</p>
      <ErrorText error={saving.error} />
    </Card>
  );
}
