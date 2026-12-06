import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type ChangeEvent } from 'react';
import type { PitScoutReport, Scout } from '@/core/domain/types.ts';
import {
  PIT_QUESTIONS,
  pitFormIsEmpty,
  pitFormOf,
  type PitAnswer,
  type PitForm as Form,
  type PitMechanism,
  type PitQuestionKey,
  type PitSource,
  type PitState,
} from '@/core/services/pitScouting.ts';
import { createDrafts } from '@/shared/lib/drafts.ts';
import { useServices } from '@/shared/lib/services.ts';
import { useUnsavedWarning } from '@/shared/lib/useUnsavedWarning.ts';
import { Card } from '@/shared/ui/Card.tsx';
import { ErrorText } from '@/shared/ui/Notice.tsx';
import { uuidv4 } from '@/shared/lib/ids.ts';
import { navigate } from '@/shared/lib/navigate.ts';
import { FIELD, PRIMARY, SECONDARY } from '@/shared/ui/styles.ts';
import { PitPhotos } from './PitPhotos.tsx';
import { Loading } from '@/shared/ui/Loading.tsx';

/** Rascunhos não salvos: trocar de equipe ou de tela não descarta o que foi digitado. */
const drafts = createDrafts<Form>('pit');

export function PitForm({ eventId, teamId, nextTeamId }: { eventId: string; teamId: string; nextTeamId?: string }) {
  const { pit, liveScouting } = useServices();
  const data = useQuery({
    queryKey: ['pit', 'form', eventId, teamId],
    queryFn: async () => ({
      report: await pit.find(eventId, teamId),
      ownReportId: await pit.photoReportId(eventId, teamId),
      scouts: await liveScouting.listScouts(),
      currentScoutId: await liveScouting.getCurrentScoutId(),
    }),
    // O rascunho do formulário não deve ser trocado enquanto se digita.
    gcTime: 0,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
  if (data.error) return <ErrorText error={data.error} />;
  if (!data.data) return <Loading />;
  return <Editor eventId={eventId} teamId={teamId} nextTeamId={nextTeamId} {...data.data} />;
}

interface Props {
  eventId: string;
  teamId: string;
  nextTeamId: string | undefined;
  report: PitScoutReport | undefined;
  ownReportId: string | undefined;
  scouts: Scout[];
  currentScoutId: string | undefined;
}

const STEPS = ['Equipe', 'Capacidades', 'Coleta', 'Diferenciais', 'Mecanismos', 'Fechar'] as const;
const STATE_LABEL: Record<PitState, string> = { answered: 'Informar', none: 'Nada / não', unknown: 'Sem informação' };
const SOURCE_OPTIONS: { value: PitSource; label: string }[] = [
  { value: 'team', label: 'A equipe disse' },
  { value: 'scout', label: 'Eu observei' },
];
const STEP_QUESTIONS: Record<number, PitQuestionKey[]> = {
  1: ['capabilities'],
  2: ['collectHow', 'collectFrom'],
  3: ['unusual', 'limitations'],
};

const CHOICE = 'min-h-12 flex-1 cursor-pointer touch-manipulation rounded-xl border px-3 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-gold';
const choiceClass = (on: boolean) => `${CHOICE} ${on ? 'border-brand bg-brand text-on-brand' : 'border-line-strong bg-surface-2'}`;

function Question({ id, label, hint, answer, onChange }: { id: string; label: string; hint: string; answer: PitAnswer; onChange: (a: PitAnswer) => void }) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-base font-semibold">{label}</legend>
      <p className="text-xs text-muted">{hint}</p>
      <div className="flex gap-2" role="radiogroup" aria-label={label}>
        {(['answered', 'none', 'unknown'] as const).map((state) => (
          <button
            key={state}
            type="button"
            role="radio"
            aria-checked={answer.state === state}
            className={choiceClass(answer.state === state)}
            onClick={() => onChange({ ...answer, state, source: state === 'unknown' ? '' : answer.source })}
          >
            {STATE_LABEL[state]}
          </button>
        ))}
      </div>
      {answer.state === 'answered' && (
        <textarea
          id={id}
          aria-label={label}
          className={FIELD}
          rows={3}
          value={answer.text}
          onChange={(e: ChangeEvent<HTMLTextAreaElement>) => onChange({ ...answer, text: e.target.value })}
        />
      )}
      {answer.state !== 'unknown' && (
        <div className="flex gap-2" role="radiogroup" aria-label="Origem da informação">
          {SOURCE_OPTIONS.map((o) => (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={answer.source === o.value}
              className={choiceClass(answer.source === o.value)}
              onClick={() => onChange({ ...answer, source: answer.source === o.value ? '' : o.value })}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}
    </fieldset>
  );
}

function Editor({ eventId, teamId, nextTeamId, report, ownReportId, scouts, currentScoutId }: Props) {
  const { pit } = useServices();
  const queryClient = useQueryClient();
  const [reportId, setReportId] = useState(ownReportId);
  const draftKey = `${eventId}:${teamId}`;
  const [form, setForm] = useState<Form>(() => drafts.get(draftKey) ?? pitFormOf(report));
  const [saved, setSaved] = useState<Form>(() => pitFormOf(report));
  const [step, setStep] = useState(0);
  const [scoutId, setScoutId] = useState(() => report?.scoutId ?? scouts.find((s) => s.id === currentScoutId)?.id ?? '');
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  useUnsavedWarning(dirty);
  useEffect(() => {
    if (dirty) drafts.set(draftKey, form);
    else drafts.clear(draftKey);
  }, [dirty, draftKey, form]);

  const saving = useMutation({
    mutationFn: async (values: Form) => ({ report: await pit.save({ eventId, teamId, scoutId }, values), values }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['pit', 'list'] }),
  });
  useEffect(() => {
    if (!saving.data) return;
    setReportId(saving.data.report.id);
    setSaved(saving.data.values);
  }, [saving.data]);

  const setAnswer = (key: PitQuestionKey) => (a: PitAnswer) => setForm({ ...form, answers: { ...form.answers, [key]: a } });
  const setMechanism = (id: string, changes: Partial<PitMechanism>) =>
    setForm({ ...form, mechanisms: form.mechanisms.map((m) => (m.id === id ? { ...m, ...changes } : m)) });
  const savedIds = saved.mechanisms.map((m) => m.id);

  async function saveAndNext() {
    await saving.mutateAsync(form);
    if (nextTeamId) navigate('pit-scouting', eventId, nextTeamId);
  }

  const questions = STEP_QUESTIONS[step] ?? [];
  const empty = pitFormIsEmpty(form);
  const status = saving.isPending ? 'Salvando…' : dirty ? 'Alterações não salvas' : reportId ? 'Salvo neste aparelho' : '';

  return (
    <Card title="Entrevista de pit">
      <ol className="mb-3 flex gap-1" aria-label="Etapas">
        {STEPS.map((name, i) => (
          <li key={name} className="flex-1">
            <button
              type="button"
              aria-current={i === step ? 'step' : undefined}
              className={`h-9 w-full cursor-pointer rounded-lg text-xs font-medium ${i === step ? 'bg-brand text-on-brand' : 'bg-surface-2 text-soft'}`}
              onClick={() => setStep(i)}
            >
              <span className="sr-only">{i + 1}. </span>
              <span className="hidden sm:inline">{name}</span>
              <span className="sm:hidden">{i + 1}</span>
            </button>
          </li>
        ))}
      </ol>
      <p className="mb-3 text-xs text-muted" aria-live="polite">
        Etapa {step + 1} de {STEPS.length}: {STEPS[step]}. Nada é obrigatório; “Sem informação” não é o mesmo que “Nada / não”.
      </p>

      <form
        className="space-y-5"
        onSubmit={(e: { preventDefault(): void }) => {
          e.preventDefault();
          saving.mutate(form);
        }}
      >
        <div key={step} className="sb-in space-y-5">
          {step === 0 && (
            <>
              <label className="block text-sm">
                Preenchido por
                <select className={`${FIELD} min-h-12`} required value={scoutId} onChange={(e: ChangeEvent<HTMLSelectElement>) => setScoutId(e.target.value)}>
                  <option value="">Selecione seu nome…</option>
                  {scouts.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm">
                Nome ou identificação do robô (opcional)
                <input className={`${FIELD} min-h-12`} value={form.robotName} onChange={(e: ChangeEvent<HTMLInputElement>) => setForm({ ...form, robotName: e.target.value })} />
              </label>
            </>
          )}
          {questions.map((key) => {
            const q = PIT_QUESTIONS.find((x) => x.key === key)!;
            return <Question key={key} id={`pit-${key}`} label={q.label} hint={q.hint} answer={form.answers[key]} onChange={setAnswer(key)} />;
          })}
          {step === 4 && (
            <div className="space-y-4">
              <p className="text-sm text-muted">Cadastre quantos mecanismos importantes quiser. Salve a ficha para fotografar cada um.</p>
              {form.mechanisms.length === 0 && <p className="text-sm text-soft">Nenhum mecanismo ainda.</p>}
              {form.mechanisms.map((m, index) => (
                <div key={m.id} className="space-y-2 rounded-xl border border-line p-3">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-sm">Mecanismo {index + 1}</strong>
                    <button
                      type="button"
                      className={`${SECONDARY} min-h-10 text-sm`}
                      onClick={() => setForm({ ...form, mechanisms: form.mechanisms.filter((x) => x.id !== m.id) })}
                    >
                      Remover
                    </button>
                  </div>
                  <label className="block text-sm">
                    Nome
                    <input className={`${FIELD} min-h-12`} value={m.name} onChange={(e: ChangeEvent<HTMLInputElement>) => setMechanism(m.id, { name: e.target.value })} />
                  </label>
                  <label className="block text-sm">
                    Descrição rápida
                    <textarea className={FIELD} rows={2} value={m.description} onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setMechanism(m.id, { description: e.target.value })} />
                  </label>
                  <label className="block text-sm">
                    Diferencial ou característica interessante
                    <textarea className={FIELD} rows={2} value={m.differential} onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setMechanism(m.id, { differential: e.target.value })} />
                  </label>
                  <PitPhotos
                    reportId={savedIds.includes(m.id) ? reportId : undefined}
                    mechanismId={m.id}
                    label="Fotos deste mecanismo"
                    needsSave="Salve a ficha com este mecanismo para fotografá-lo."
                  />
                </div>
              ))}
              <button type="button" className={`${SECONDARY} min-h-12 w-full`} onClick={() => setForm({ ...form, mechanisms: [...form.mechanisms, { id: uuidv4(), name: '', description: '', differential: '' }] })}>
                + Adicionar mecanismo
              </button>
            </div>
          )}
          {step === 5 && (
            <>
              <label className="block text-sm">
                Observações livres (curtas)
                <textarea className={FIELD} rows={3} value={form.notes} onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setForm({ ...form, notes: e.target.value })} />
              </label>
              {Object.keys(form.legacy).length > 0 && (
                <div className="rounded-xl border border-line p-3 text-sm">
                  <h3 className="mb-1 font-semibold">Ficha anterior (somente leitura)</h3>
                  <dl className="space-y-1">
                    {Object.entries(form.legacy).map(([key, value]) => (
                      <div key={key}>
                        <dt className="inline text-muted">{key}: </dt>
                        <dd className="inline">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
              <PitPhotos reportId={reportId} label="Fotos gerais do robô" />
              {report && !reportId && (
                <p className="text-sm text-warn">Ficha importada de outro aparelho: salve para criar a deste e anexar fotos.</p>
              )}
            </>
          )}
        </div>

        <div className="sticky bottom-0 -mx-4 space-y-1 border-t border-line bg-surface px-4 py-2">
          <div className="flex gap-2">
            <button type="button" className={`${SECONDARY} min-h-12 flex-1`} disabled={step === 0} onClick={() => setStep(step - 1)}>
              Voltar
            </button>
            <button type="button" className={`${SECONDARY} min-h-12 flex-1`} disabled={step === STEPS.length - 1} onClick={() => setStep(step + 1)}>
              Avançar
            </button>
            <button type="submit" className={`${PRIMARY} min-h-12 flex-1`} disabled={saving.isPending || empty || !scoutId}>
              Salvar
            </button>
          </div>
          {step === STEPS.length - 1 && nextTeamId && (
            <button type="button" className={`${SECONDARY} min-h-12 w-full`} disabled={saving.isPending || empty || !scoutId} onClick={() => void saveAndNext().catch(() => undefined)}>
              Salvar e ir para a próxima equipe
            </button>
          )}
          <span role="status" className={`block text-xs ${dirty ? 'text-warn' : 'text-ok'}`}>
            {status}
            {!scoutId && ' · Escolha “Preenchido por” na etapa Equipe para salvar.'}
          </span>
          <ErrorText error={saving.error} />
        </div>
      </form>
      <PitPhotos reportId={reportId} orphansOf={form.mechanisms.map((m) => m.id)} label="Fotos de mecanismos removidos" />
    </Card>
  );
}
