import { EmptyState } from '@/shared/ui/Notice.tsx';
import { LoadDemoButton } from './LoadDemoButton.tsx';

export function NoData({ what }: { what: string }) {
  return (
    <EmptyState>
      <p className="mb-3">Ainda não há {what} neste aparelho. Importe um arquivo no Painel ou use a demonstração.</p>
      <LoadDemoButton />
    </EmptyState>
  );
}
