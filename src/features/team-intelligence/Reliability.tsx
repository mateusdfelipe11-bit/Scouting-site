import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ChangeEvent } from 'react';
import { INCIDENT_CATEGORIES, type IncidentCategory, type Scout } from '@/core/domain/types.ts';
import { RELIABILITY_LABELS, reliabilityLabel, type TeamProfile } from '@/core/services/intelligence.ts';
import { matchName } from '@/features/live-scouting/format.ts';
import { useServices } from '@/shared/lib/services.ts';
import { Card } from '@/shared/ui/Card.tsx';
import { dateTime } from '@/shared/ui/format.ts';
import { ErrorText } from '@/shared/ui/Notice.tsx';
import { FIELD, PRIMARY } from '@/shared/ui/styles.ts';
import { TextArea } from '@/shared/ui/TextArea.tsx';

export const INCIDENT_LABEL: Record<IncidentCategory, string> = {
  mechanical: 'Problema mecânico',
  electrical: 'Problema elétrico',
  stopped: 'Parou na partida',
  recurring: 'Problema recorrente',
  lost_function: 'Perda de função',
  other: 'Outro',
};

type Submit = { preventDefault(): void };

export function Reliability({ profile }: { profile: TeamProfile }) {
  const { liveScouting } = useServices();
  const scouts = useQuery({ queryKey: ['live', 'scouts'], queryFn: () => liveScouting.listScouts() });
  const author = (id: string | undefined) => scouts.data?.find((s) => s.id === id)?.name ?? 'sem autor';
  const current = profile.ratings[0];

  return (
    <div className="space-y-3">
      <Card title="Avaliação atual — OPINIÃO da equipe">
        {current ? (
          <>
            <p className="text-2xl font-bold">
              {current.score}/5 · {reliabilityLabel(current.score)}
            </p>
            <p className="text-sm">{current.justification}</p>
            <p className="text-xs text-muted">
              {author(current.scoutId)} · {dateTime(current.createdAt)}
            </p>
          </>
        ) : (
          <p className="text-muted">Sem avaliação.</p>
        )}
      </Card>
      <RatingForm profile={profile} scouts={scouts.data ?? []} />
      {profile.ratings.length > 1 && (
        <Card title="Avaliações anteriores">
          <ul className="divide-y divide-line text-sm">
            {profile.ratings.slice(1).map((r) => (
              <li key={r.id} className="py-2">
                {r.score}/5 · {reliabilityLabel(r.score)} — {r.justification}
                <span className="block text-xs text-muted">
                  {author(r.scoutId)} · {dateTime(r.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <IncidentForm profile={profile} scouts={scouts.data ?? []} />
      <Card title={`Ocorrências (${profile.incidents.length})`}>
        {!profile.incidents.length && <p className="text-muted">Nenhuma registrada. Isso não garante que não houve problemas.</p>}
        <ul className="divide-y divide-line text-sm">
          {profile.incidents.map((i) => {
            const match = profile.matches.find((m) => m.match.id === i.matchId)?.match;
            return (
              <li key={i.id} className="py-2">
                <strong>{INCIDENT_LABEL[i.category]}</strong>
                {match && ` · ${matchName(match)}`} — {i.description}
                <span className="block text-xs text-muted">
                  {author(i.scoutId)} · {dateTime(i.createdAt)}
                </span>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}

function Author({ scouts, value, onChange }: { scouts: Scout[]; value: string; onChange: (id: string) => void }) {
  return (
    <label className="block text-sm">
      Registrado por
      <select className={FIELD} value={value} onChange={(e: ChangeEvent<HTMLSelectElement>) => onChange(e.target.value)}>
        <option value="">Não informar</option>
        {scouts.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </select>
    </label>
  );
}

function RatingForm({ profile, scouts }: { profile: TeamProfile; scouts: Scout[] }) {
  const { intelligence } = useServices();
  const queryClient = useQueryClient();
  const [score, setScore] = useState('');
  const [justification, setJustification] = useState('');
  const [scoutId, setScoutId] = useState('');
  const saving = useMutation({
    mutationFn: () =>
      intelligence.addRating({
        teamId: profile.team.id,
        score: Number(score),
        justification,
        // Só vincula ao evento se a equipe jogar nele (evita misturar real e demonstração).
        ...(profile.event && profile.matches.length > 0 && { eventId: profile.event.id }),
        ...(scoutId && { scoutId }),
      }),
    onSuccess: () => {
      setScore('');
      setJustification('');
      return queryClient.invalidateQueries();
    },
  });
  return (
    <Card title="Nova avaliação (a anterior fica no histórico)">
      <form
        className="space-y-2"
        onSubmit={(e: Submit) => {
          e.preventDefault();
          saving.mutate();
        }}
      >
        <label className="block text-sm">
          Nota
          <select className={FIELD} required value={score} onChange={(e: ChangeEvent<HTMLSelectElement>) => setScore(e.target.value)}>
            <option value="">Selecione…</option>
            {RELIABILITY_LABELS.map((label, i) => (
              <option key={label} value={i + 1}>
                {i + 1} — {label}
              </option>
            ))}
          </select>
        </label>
        <TextArea label="Justificativa" required value={justification} onChange={setJustification} />
        <Author scouts={scouts} value={scoutId} onChange={setScoutId} />
        <button type="submit" className={PRIMARY} disabled={saving.isPending}>
          Salvar avaliação
        </button>
        <ErrorText error={saving.error} />
      </form>
    </Card>
  );
}

function IncidentForm({ profile, scouts }: { profile: TeamProfile; scouts: Scout[] }) {
  const { intelligence } = useServices();
  const queryClient = useQueryClient();
  const [category, setCategory] = useState<IncidentCategory>('mechanical');
  const [matchId, setMatchId] = useState('');
  const [description, setDescription] = useState('');
  const [scoutId, setScoutId] = useState('');
  const saving = useMutation({
    mutationFn: () =>
      intelligence.addIncident({
        teamId: profile.team.id,
        category,
        description,
        // Só vincula ao evento se a equipe jogar nele (evita misturar real e demonstração).
        ...(profile.event && profile.matches.length > 0 && { eventId: profile.event.id }),
        ...(matchId && { matchId }),
        ...(scoutId && { scoutId }),
      }),
    onSuccess: () => {
      setDescription('');
      return queryClient.invalidateQueries();
    },
  });
  return (
    <Card title="Registrar ocorrência">
      <form
        className="space-y-2"
        onSubmit={(e: Submit) => {
          e.preventDefault();
          saving.mutate();
        }}
      >
        <label className="block text-sm">
          Categoria
          <select
            className={FIELD}
            value={category}
            onChange={(e: ChangeEvent<HTMLSelectElement>) => setCategory(e.target.value as IncidentCategory)}
          >
            {INCIDENT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {INCIDENT_LABEL[c]}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          Partida (se souber)
          <select className={FIELD} value={matchId} onChange={(e: ChangeEvent<HTMLSelectElement>) => setMatchId(e.target.value)}>
            <option value="">Fora de partida / não sei</option>
            {profile.matches.map(({ match }) => (
              <option key={match.id} value={match.id}>
                {matchName(match)}
              </option>
            ))}
          </select>
        </label>
        <TextArea label="O que aconteceu" required value={description} onChange={setDescription} />
        <Author scouts={scouts} value={scoutId} onChange={setScoutId} />
        <button type="submit" className={PRIMARY} disabled={saving.isPending}>
          Salvar ocorrência
        </button>
        <ErrorText error={saving.error} />
      </form>
    </Card>
  );
}
