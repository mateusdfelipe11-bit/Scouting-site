import type { SyncStatus } from '@/core/sync/SyncGateway.ts';
import { useOnline } from '@/shared/lib/useOnline.ts';

const SYNC_LABEL: Record<SyncStatus['state'], string> = { 'not-configured': 'sem sincronização' };

interface Props {
  unsaved: number;
  error: string | undefined;
  sync: SyncStatus;
  onRetry: () => void;
}

export function StatusLine({ unsaved, error, sync, onRetry }: Props) {
  const online = useOnline();
  return (
    <div className="text-xs text-muted" aria-live="polite">
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {unsaved} não salvo(s): {error}{' '}
          <button type="button" className="cursor-pointer underline" onClick={onRetry}>
            Tentar novamente
          </button>
        </p>
      ) : (
        <span>{unsaved ? 'Salvando…' : 'Salvo neste aparelho'}</span>
      )}{' '}
      · {online ? 'Online' : 'Offline'} · {SYNC_LABEL[sync.state]}
    </div>
  );
}
