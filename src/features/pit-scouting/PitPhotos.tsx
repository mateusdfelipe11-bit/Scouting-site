import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type ChangeEvent } from 'react';
import { useServices } from '@/shared/lib/services.ts';
import { uuidv4 } from '@/shared/lib/ids.ts';
import { ErrorText } from '@/shared/ui/Notice.tsx';
import { SECONDARY } from '@/shared/ui/styles.ts';

interface Props {
  reportId: string | undefined;
  /** Sem `mechanismId`: fotos gerais do robô. Com `orphans`, fotos de mecanismos que já não existem. */
  mechanismId?: string;
  orphansOf?: string[];
  label?: string;
  /** Mensagem quando ainda não há ficha salva. */
  needsSave?: string;
}

export function PitPhotos({ reportId, mechanismId, orphansOf, label = 'Fotos', needsSave = 'Salve a ficha para anexar fotos.' }: Props) {
  const { pit } = useServices();
  const queryClient = useQueryClient();
  const photos = useQuery({
    queryKey: ['pit', 'photos', reportId],
    queryFn: () => pit.listPhotos(reportId!),
    enabled: reportId !== undefined,
  });
  const adding = useMutation({
    mutationFn: async (files: File[]) => {
      for (const file of files) {
        await pit.addPhoto({
          id: uuidv4(),
          reportId: reportId!,
          ...(mechanismId === undefined ? {} : { mechanismId }),
          name: file.name,
          blob: file,
        });
      }
    },
    // Se uma foto falhar, as anteriores já foram gravadas e precisam aparecer.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['pit', 'photos'] }),
  });

  function onFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (files.length) adding.mutate(files);
  }

  const shown = (photos.data ?? []).filter((p) =>
    orphansOf ? p.mechanismId !== undefined && !orphansOf.includes(p.mechanismId) : p.mechanismId === mechanismId,
  );
  if (orphansOf && !shown.length) return null;

  return (
    <div className="mt-3">
      <h3 className="text-sm font-semibold">{label}</h3>
      {!orphansOf &&
        (reportId ? (
          <div className="mt-1 flex flex-wrap gap-2">
            <label className={`${SECONDARY} inline-block min-h-11 focus-within:outline-2 focus-within:outline-gold`}>
              Fotografar
              <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={onFiles} />
            </label>
            <label className={`${SECONDARY} inline-block min-h-11 focus-within:outline-2 focus-within:outline-gold`}>
              Da galeria
              <input type="file" accept="image/*" multiple className="sr-only" onChange={onFiles} />
            </label>
          </div>
        ) : (
          <p className="text-sm text-muted">{needsSave}</p>
        ))}
      <ErrorText error={adding.error} />
      <ul className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
        {shown.map((photo) => (
          <li key={photo.id}>
            <Thumbnail blob={photo.blob} name={photo.name} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function Thumbnail({ blob, name }: { blob: Blob; name: string }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    const created = URL.createObjectURL(blob);
    setUrl(created);
    return () => URL.revokeObjectURL(created);
  }, [blob]);
  return url ? (
    <a href={url} target="_blank" rel="noreferrer">
      <img src={url} alt={name} className="aspect-square w-full rounded-lg object-cover" />
    </a>
  ) : null;
}
