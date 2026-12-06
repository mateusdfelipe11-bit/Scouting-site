import { useState } from 'react';
import { ErrorText } from '@/shared/ui/Notice.tsx';
import { PRIMARY, SECONDARY } from '@/shared/ui/styles.ts';

export type SessionAction = 'end' | 'restart';

const NEW_AFTER_END = {
  button: 'Nova sessão (começa em zero)',
  question:
    'Abrir outra sessão com zero ponto? A encerrada fica no histórico, mas sai das médias: passa a valer a nova, depois de encerrada.',
};

const COPY: Record<SessionAction, { button: string; question: string }> = {
  end: { button: 'Encerrar sessão', question: 'Encerrar? A pontuação fica final e não aceita novas ações.' },
  restart: {
    button: 'Reiniciar pontuação',
    question: 'Encerrar esta sessão e abrir outra com zero ponto? O histórico é mantido.',
  },
};

interface Props {
  ended: boolean;
  busy: boolean;
  onConfirm: (action: SessionAction) => Promise<void>;
}

export function SessionControls({ ended, busy, onConfirm }: Props) {
  const [asking, setAsking] = useState<SessionAction>();
  const [error, setError] = useState<Error>();

  const run = (action: SessionAction) => {
    setError(undefined);
    onConfirm(action).then(
      () => setAsking(undefined),
      (cause: unknown) => setError(cause instanceof Error ? cause : new Error(String(cause))),
    );
  };

  const actions: readonly SessionAction[] = ended ? ['restart'] : ['end', 'restart'];
  const copy = (action: SessionAction) => (ended ? NEW_AFTER_END : COPY[action]);

  return (
    <div className="space-y-2 border-t border-line pt-3">
      {asking ? (
        <div role="alertdialog" aria-label="Confirmação" className="space-y-2 rounded-lg border border-gold p-3">
          <p>{copy(asking).question}</p>
          <div className="flex gap-2">
            <button type="button" className={PRIMARY} disabled={busy} onClick={() => run(asking)}>
              Confirmar
            </button>
            <button type="button" className={SECONDARY} disabled={busy} onClick={() => setAsking(undefined)}>
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {actions.map((action) => (
            <button key={action} type="button" className={`${SECONDARY} text-sm`} onClick={() => setAsking(action)}>
              {copy(action).button}
            </button>
          ))}
        </div>
      )}
      <ErrorText error={error} />
    </div>
  );
}
