import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useServices } from '@/shared/lib/services.ts';
import { ErrorText } from '@/shared/ui/Notice.tsx';
import { PRIMARY, SECONDARY } from '@/shared/ui/styles.ts';

export function LoadDemoButton() {
  const services = useServices();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const loading = useMutation({
    mutationFn: () => services.loadDemoData(),
    onSuccess: () => queryClient.invalidateQueries(),
  });

  return (
    <div className="space-y-2">
      {!confirming ? (
        <button type="button" className={SECONDARY} onClick={() => setConfirming(true)}>
          Carregar dados de DEMONSTRAÇÃO
        </button>
      ) : (
        <div className="space-y-2 rounded-lg border border-demo p-3 text-sm">
          <p>
            Grava neste aparelho um evento fictício (equipes 99001–99006, 3 partidas, 6 scouts). Ele permanece salvo e
            entra nas exportações. Se este aparelho tem dados reais, prefira outro perfil de navegador.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              className={PRIMARY}
              disabled={loading.isPending}
              onClick={() => {
                loading.mutate();
                setConfirming(false);
              }}
            >
              Confirmar
            </button>
            <button type="button" className={SECONDARY} onClick={() => setConfirming(false)}>
              Cancelar
            </button>
          </div>
        </div>
      )}
      {loading.data && (
        <p role="status" className="text-sm text-ok">
          {loading.data.inserted ? 'Dados de demonstração carregados.' : 'Os dados de demonstração já estavam carregados.'}
        </p>
      )}
      <ErrorText error={loading.error} />
    </div>
  );
}
