import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ChangeEvent } from 'react';
import { useServices } from '@/shared/lib/services.ts';
import { Card } from '@/shared/ui/Card.tsx';

export function SeasonConfigImport() {
  const { liveScouting } = useServices();
  const queryClient = useQueryClient();
  const configs = useQuery({ queryKey: ['live', 'configs'], queryFn: () => liveScouting.listSeasonConfigs() });
  const importing = useMutation({
    mutationFn: async (file: File) => liveScouting.importSeasonConfig(await file.text()),
    onSuccess: () => queryClient.invalidateQueries(),
  });

  function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) importing.mutate(file);
  }

  return (
    <Card title="Botões de pontuação (configuração da temporada)">
      <ul className="mb-3 text-sm text-soft">
        {configs.data?.map((config) => (
          <li key={config.id}>
            {config.season} · versão {config.version} · {config.actions.length} ações
          </li>
        ))}
        {configs.data?.length === 0 && <li className="text-muted">Nenhuma configuração importada.</li>}
      </ul>
      <label className="inline-block cursor-pointer rounded-lg border border-line-strong px-4 py-2 focus-within:outline-2 focus-within:outline-gold">
        Importar configuração
        <input type="file" accept="application/json,.json" className="sr-only" onChange={onFileChange} />
      </label>
      {importing.error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {importing.error.message}
        </p>
      )}
    </Card>
  );
}
