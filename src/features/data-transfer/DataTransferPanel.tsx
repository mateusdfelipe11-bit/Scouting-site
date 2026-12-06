import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ChangeEvent } from 'react';
import { downloadTextFile } from '@/shared/lib/download.ts';
import { useServices } from '@/shared/lib/services.ts';
import { Card } from '@/shared/ui/Card.tsx';

const BUTTON =
  'cursor-pointer rounded-lg px-4 py-2 font-medium focus-visible:outline-2 focus-visible:outline-gold';

export function DataTransferPanel() {
  const services = useServices();
  const queryClient = useQueryClient();

  const exporting = useMutation({
    mutationFn: async () => {
      const json = await services.exportJson();
      downloadTextFile(`sbss-backup-${new Date().toISOString().replace(/[:.]/g, '-')}.json`, json);
    },
  });

  const importing = useMutation({
    mutationFn: async (file: File) => services.importJson(await file.text()),
    onSuccess: () => queryClient.invalidateQueries(),
  });

  function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ''; // permite reimportar o mesmo arquivo
    if (file) importing.mutate(file);
  }

  const error = exporting.error ?? importing.error;

  return (
    <Card title="Exportar e importar (JSON)">
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          className={`${BUTTON} bg-brand text-on-brand`}
          disabled={exporting.isPending}
          onClick={() => exporting.mutate()}
        >
          Exportar dados
        </button>
        <label className={`${BUTTON} border border-line-strong focus-within:outline-2 focus-within:outline-gold`}>
          Importar arquivo
          <input
            type="file"
            accept="application/json,.json"
            className="sr-only"
            disabled={importing.isPending}
            onChange={onFileChange}
          />
        </label>
      </div>
      <p className="mt-2 text-sm text-muted">
        A importação mescla os registros e não apaga nada. Fotos de pit não são exportadas. Em conflito, vale a versão atualizada mais recentemente.
      </p>
      {importing.data && (
        <p role="status" className="mt-2 text-sm text-ok">
          Importação concluída: {importing.data.inserted} novos, {importing.data.updated} atualizados,{' '}
          {importing.data.skipped} ignorados.
        </p>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm break-words text-danger">
          {error.message}
        </p>
      )}
    </Card>
  );
}
