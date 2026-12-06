import { useMutation, useQueryClient } from '@tanstack/react-query';
import { isDemoId } from '@/core/services/demoData.ts';
import type { Team } from '@/core/domain/types.ts';
import { useServices } from '@/shared/lib/services.ts';
import { ErrorText } from '@/shared/ui/Notice.tsx';
import { SECONDARY } from '@/shared/ui/styles.ts';

/** Consulta manual ao Statbotics. Equipes de demonstração nunca são consultadas. */
export function EpaRefresh({ teams, year }: { teams: Team[]; year: number }) {
  const { intelligence } = useServices();
  const queryClient = useQueryClient();
  const real = teams.filter((t) => !isDemoId(t.id)).map((t) => t.number);
  const refresh = useMutation({
    mutationFn: () => intelligence.refreshEpa(real, year),
    // Mesmo com falha parcial, mostra o que foi atualizado.
    onSettled: () => queryClient.invalidateQueries(),
  });
  if (!real.length) {
    return <p className="text-sm text-muted">Equipes de demonstração não são consultadas no Statbotics (não existem lá).</p>;
  }
  return (
    <div className="space-y-1">
      <button type="button" className={SECONDARY} disabled={refresh.isPending} onClick={() => refresh.mutate()}>
        {refresh.isPending ? 'Consultando…' : `Consultar Statbotics (${year})`}
      </button>
      {refresh.isSuccess && <p role="status" className="text-sm text-ok">Consulta concluída e salva neste aparelho.</p>}
      <ErrorText error={refresh.error} />
    </div>
  );
}
