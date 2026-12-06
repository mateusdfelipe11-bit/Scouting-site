import type { ReactNode } from 'react';
import { Icon } from './Icon.tsx';

/** Cabeçalho de módulo: placa com o ícone do módulo, título em fonte de painel e filete de identidade. */
export function PageHeader({ title, description, badge, icon }: { title: string; description: string; badge?: ReactNode; icon?: string }) {
  return (
    <div className="relative border-b border-line pb-3">
      <span aria-hidden="true" className="absolute bottom-[-1px] left-0 h-0.5 w-16 bg-gradient-to-r from-brand to-gold" />
      <div className="flex items-start gap-3">
        {icon && (
          <span aria-hidden="true" className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line-strong bg-surface-2 text-brand">
            <Icon name={icon} className="h-5 w-5" />
          </span>
        )}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="sb-display text-2xl">{title}</h1>
            {badge}
          </div>
          <p className="text-sm text-muted">{description}</p>
        </div>
      </div>
    </div>
  );
}
