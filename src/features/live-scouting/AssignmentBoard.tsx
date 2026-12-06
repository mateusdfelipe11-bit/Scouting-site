import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ChangeEvent } from 'react';
import { planIssues, type MatchBoard } from '@/core/services/assignments.ts';
import { useServices } from '@/shared/lib/services.ts';
import { FIELD, PRIMARY } from '@/shared/ui/styles.ts';
import { ALLIANCE_CLASS, ALLIANCE_LABEL } from './format.ts';
import { Loading } from '@/shared/ui/Loading.tsx';

export function AssignmentBoard({ matchId }: { matchId: string }) {
  const { liveScouting } = useServices();
  const board = useQuery({
    queryKey: ['live', 'board', matchId],
    queryFn: async () => ({
      ...(await liveScouting.getMatchBoard(matchId)),
      draft: await liveScouting.readAssignmentDraft(matchId),
    }),
    // O formulário parte do rascunho: não pode vir de um cache antigo.
    gcTime: 0,
  });

  if (board.error) return <p role="alert" className="text-danger">{board.error.message}</p>;
  if (!board.data) return <Loading />;
  // A chave descarta o rascunho quando os dados salvos mudam.
  const saved = board.data.slots.map((s) => s.scoutId ?? '').join();
  return <BoardForm key={saved} board={board.data} />;
}

function BoardForm({ board }: { board: MatchBoard & { draft: Record<string, string> | null } }) {
  const { liveScouting } = useServices();
  const queryClient = useQueryClient();
  const [choice, setChoice] = useState<Record<string, string>>(() =>
    Object.fromEntries(board.slots.map((s) => [s.teamId, board.draft?.[s.teamId] ?? s.scoutId ?? ''])),
  );
  const [draftError, setDraftError] = useState<string>();
  function choose(teamId: string, scoutId: string) {
    const next = { ...choice, [teamId]: scoutId };
    setChoice(next);
    const changed = board.slots.some((s) => (s.scoutId ?? '') !== (next[s.teamId] ?? ''));
    setDraftError(undefined);
    liveScouting
      .writeAssignmentDraft(board.match.id, changed ? next : null)
      .catch(() => setDraftError('Não foi possível guardar o rascunho. Salve antes de sair desta tela.'));
  }
  const plan = board.slots.flatMap((s) => (choice[s.teamId] ? [{ teamId: s.teamId, scoutId: choice[s.teamId]! }] : []));
  const issues = planIssues(board.match, plan, board.scouts);
  const dirty = board.slots.some((s) => (s.scoutId ?? '') !== (choice[s.teamId] ?? ''));
  const saving = useMutation({
    mutationFn: () => liveScouting.saveMatchAssignments(board.match.id, plan),
    onSuccess: () => queryClient.invalidateQueries(),
  });

  return (
    <div className="space-y-3">
      {board.conflicts.length > 0 && (
        <p role="alert" className="text-warn">
          Conflito nos dados importados: {board.conflicts.join('; ')}. Revise e salve.
        </p>
      )}
      <ul className="space-y-2">
        {board.slots.map((slot) => (
          <li key={`${slot.alliance}-${slot.station}`} className="flex items-center gap-3">
            <span className={`w-40 shrink-0 rounded-lg px-3 py-2 ${ALLIANCE_CLASS[slot.alliance]}`}>
              <strong>{slot.team?.number ?? '?'}</strong>
              <span className="block text-xs">
                {ALLIANCE_LABEL[slot.alliance]} {slot.station}
              </span>
            </span>
            <select
              aria-label={`Scout da equipe ${slot.team?.number ?? '?'}`}
              className={FIELD}
              value={choice[slot.teamId] ?? ''}
              onChange={(e: ChangeEvent<HTMLSelectElement>) => choose(slot.teamId, e.target.value)}
            >
              <option value="">Sem scout</option>
              {board.scouts
                .filter((scout) => scout.active || scout.id === choice[slot.teamId])
                .map((scout) => (
                  <option key={scout.id} value={scout.id}>
                    {scout.name}
                  </option>
                ))}
            </select>
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted">
        {plan.length} de {board.slots.length} robôs com scout.
      </p>
      {issues.length > 0 && <p role="alert" className="text-danger">{issues.join('; ')}</p>}
      <button
        type="button"
        className={PRIMARY}
        disabled={issues.length > 0 || saving.isPending}
        onClick={() => saving.mutate()}
      >
        Salvar distribuição
      </button>
      <p role="status" className={`text-sm ${dirty ? 'text-warn' : 'text-ok'}`}>
        {dirty
          ? 'Rascunho guardado neste aparelho, mas ainda não salvo: os scouts só veem depois de “Salvar distribuição”.'
          : plan.length > 0 && 'Distribuição salva neste aparelho.'}
      </p>
      {draftError && <p role="alert" className="text-danger">{draftError}</p>}
      {saving.error && <p role="alert" className="text-danger">{saving.error.message}</p>}
      <p className="text-sm text-muted">
        Sem sincronização: depois de salvar, exporte no Painel e importe o arquivo em cada aparelho.
      </p>
    </div>
  );
}
