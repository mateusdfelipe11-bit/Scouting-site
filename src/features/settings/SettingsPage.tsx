import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { MotionLevel, ThemeChoice } from '@/core/services/preferences.ts';
import { applyToDocument, deviceReducesMotion } from '@/shared/lib/appearance.ts';
import { useServices } from '@/shared/lib/services.ts';
import { Card } from '@/shared/ui/Card.tsx';
import { ErrorText } from '@/shared/ui/Notice.tsx';
import { PageHeader } from '@/shared/ui/PageHeader.tsx';
import { Loading } from '@/shared/ui/Loading.tsx';
import { DataSection } from './DataSection.tsx';

const THEME_OPTIONS: { value: ThemeChoice; label: string; hint: string }[] = [
  { value: 'dark', label: 'Escuro', hint: 'Fundo grafite. Melhor em pavilhões com pouca luz.' },
  { value: 'light', label: 'Claro', hint: 'Fundo claro. Melhor sob luz forte ou ao ar livre.' },
  { value: 'system', label: 'Seguir o dispositivo', hint: 'Acompanha o tema do celular ou do computador.' },
];

const MOTION_OPTIONS: { value: MotionLevel; label: string; hint: string }[] = [
  { value: 'cinematic', label: 'Cinematográfico', hint: 'Entradas marcantes e movimentos mais perceptíveis.' },
  { value: 'balanced', label: 'Equilibrado', hint: 'Animações suaves e efeitos discretos. É o padrão.' },
  { value: 'subtle', label: 'Discreto', hint: 'Transições rápidas e movimentos mínimos.' },
  { value: 'reduced', label: 'Reduzido', hint: 'Sem animações: mais rápido e mais acessível.' },
];

export function SettingsPage() {
  const { preferences } = useServices();
  const queryClient = useQueryClient();
  const saved = useQuery({ queryKey: ['preferences'], queryFn: () => preferences.get() });
  const save = useMutation({
    mutationFn: (changes: { theme?: ThemeChoice; motion?: MotionLevel }) => preferences.update(changes),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['preferences'] }),
  });
  const current = saved.data;

  /** Aplica na hora e depois grava; se a gravação falhar, o erro aparece e a escolha vale só até recarregar. */
  function choose(changes: { theme?: ThemeChoice; motion?: MotionLevel }) {
    if (!current) return;
    applyToDocument({ theme: changes.theme ?? current.theme, motion: changes.motion ?? current.motion });
    save.mutate(changes);
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Configurações" icon="settings" description="Aparência e dados deste aparelho. Não há sincronização nem conta." />
      <ErrorText error={saved.error ?? save.error} />
      {!current && !saved.error && <Loading />}
      {current && (
        <>
          <Card title="Aparência · Tema">
            <Choices
              name="tema"
              options={THEME_OPTIONS}
              value={current.theme}
              onChange={(theme) => choose({ theme })}
            />
          </Card>
          <Card title="Aparência · Animações">
            <Choices
              name="animacoes"
              options={MOTION_OPTIONS}
              value={current.motion}
              onChange={(motion) => choose({ motion })}
            />
            {deviceReducesMotion() && (
              <p role="note" className="mt-3 text-sm text-warn">
                Este dispositivo pede menos movimento: as animações ficam desativadas, qualquer que seja o nível.
              </p>
            )}
            <p className="mt-3 text-xs text-muted">
              Na tela de registro da partida, nenhuma animação roda além do feedback do toque.
            </p>
          </Card>
          <DataSection />
          <p className="text-xs text-muted">
            As preferências ficam salvas neste aparelho (banco local) e voltam ao reabrir o app. Quando houver conta e
            sincronização, poderão acompanhar a pessoa.
          </p>
        </>
      )}
    </div>
  );
}

function Choices<T extends string>({
  name,
  options,
  value,
  onChange,
}: {
  name: string;
  options: { value: T; label: string; hint: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={name} className="grid gap-2 sm:grid-cols-2">
      {options.map((option) => (
        <label
          key={option.value}
          className={`flex cursor-pointer gap-3 rounded-lg border p-3 focus-within:outline-2 focus-within:outline-gold ${
            option.value === value ? 'border-brand bg-brand/10' : 'border-line-strong hover:border-brand'
          }`}
        >
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={option.value === value}
            onChange={() => onChange(option.value)}
            className="mt-1 accent-brand"
          />
          <span>
            <span className="block font-semibold">{option.label}</span>
            <span className="block text-sm text-muted">{option.hint}</span>
          </span>
        </label>
      ))}
    </div>
  );
}
