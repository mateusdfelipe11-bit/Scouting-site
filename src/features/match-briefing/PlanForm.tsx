import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import type { Alliance } from '@/core/services/assignments.ts';
import { emptyPlan, type PlanText } from '@/core/services/intelligence.ts';
import { createDrafts } from '@/shared/lib/drafts.ts';
import { useServices } from '@/shared/lib/services.ts';
import { Card } from '@/shared/ui/Card.tsx';
import { ErrorText } from '@/shared/ui/Notice.tsx';
import { PRIMARY } from '@/shared/ui/styles.ts';
import { TextArea } from '@/shared/ui/TextArea.tsx';
import { Loading } from '@/shared/ui/Loading.tsx';

/** Texto escrito por pessoas. O SBSS não preenche nem sugere nada aqui. */
const FIELDS: [keyof PlanText, string][] = [
  ['strengths', 'Pontos fortes anotados pela equipe'],
  ['limitations', 'Limitações anotadas pela equipe'],
  ['risks', 'Riscos anotados pela equipe'],
  ['priorities', 'Prioridades para o coordenador revisar'],
  ['strategy', 'Notas de estratégia para o coordenador revisar'],
];

const drafts = createDrafts<PlanText>('plan');

export function PlanForm({ matchId, alliance }: { matchId: string; alliance: Alliance }) {
  const { intelligence } = useServices();
  const plan = useQuery({
    queryKey: ['intel', 'plan', matchId, alliance],
    queryFn: async () => {
      const found = await intelligence.findPlan(matchId, alliance);
      const text = emptyPlan();
      if (found) for (const [key] of FIELDS) text[key] = found[key];
      return text;
    },
    gcTime: 0,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
  if (plan.error) return <ErrorText error={plan.error} />;
  return plan.data ? <Editor matchId={matchId} alliance={alliance} initial={plan.data} /> : <Loading />;
}

function Editor({ matchId, alliance, initial }: { matchId: string; alliance: Alliance; initial: PlanText }) {
  const { intelligence } = useServices();
  const queryClient = useQueryClient();
  const draftKey = `${matchId}:${alliance}`;
  const [text, setText] = useState(() => drafts.get(draftKey) ?? initial);
  const [saved, setSaved] = useState(initial);
  const dirty = JSON.stringify(text) !== JSON.stringify(saved);
  useEffect(() => {
    if (dirty) drafts.set(draftKey, text);
    else drafts.clear(draftKey);
  }, [dirty, draftKey, text]);
  const saving = useMutation({
    mutationFn: async (values: PlanText) => {
      await intelligence.savePlan(matchId, alliance, values);
      setSaved(values);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['counts'] }),
  });
  return (
    <Card title="Anotações da partida (escritas pela equipe)">
      <p className="mb-2 text-sm text-muted">
        O SBSS informa; o Drive Team decide. Não há aprovação registrada no sistema: o coordenador revisa e aprova.
      </p>
      <form
        className="space-y-2"
        onSubmit={(e: { preventDefault(): void }) => {
          e.preventDefault();
          saving.mutate(text);
        }}
      >
        {FIELDS.map(([key, label]) => (
          <TextArea key={key} label={label} value={text[key]} onChange={(value) => setText({ ...text, [key]: value })} />
        ))}
        <button type="submit" className={PRIMARY} disabled={saving.isPending}>
          Salvar anotações
        </button>{' '}
        <span role="status" className={`text-sm ${dirty ? 'text-warn' : 'text-ok'}`}>
          {dirty ? 'Alterações não salvas' : saving.isSuccess ? 'Salvo neste aparelho' : ''}
        </span>
        <ErrorText error={saving.error} />
      </form>
    </Card>
  );
}
