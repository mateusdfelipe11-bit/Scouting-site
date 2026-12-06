import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { applyToDocument } from '@/shared/lib/appearance.ts';
import { useServices } from '@/shared/lib/services.ts';

/** Restaura as preferências salvas ao abrir o app e as mantém aplicadas. */
export function AppearanceSync() {
  const { preferences } = useServices();
  const saved = useQuery({ queryKey: ['preferences'], queryFn: () => preferences.get() });
  const theme = saved.data?.theme;
  const motion = saved.data?.motion;
  useEffect(() => {
    if (theme && motion) return applyToDocument({ theme, motion });
    return undefined;
  }, [theme, motion]);
  return null;
}
