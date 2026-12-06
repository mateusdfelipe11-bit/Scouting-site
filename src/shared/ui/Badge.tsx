import type { ReactNode } from 'react';

const TONES = {
  demo: 'border-demo text-demo',
  ok: 'border-ok text-ok',
  neutral: 'border-line-strong text-soft',
} as const;

export function Badge({ tone = 'neutral', children }: { tone?: keyof typeof TONES; children: ReactNode }) {
  return <span className={`inline-block rounded-full border px-2 py-0.5 text-xs whitespace-nowrap ${TONES[tone]}`}>{children}</span>;
}

export const DemoBadge = () => <Badge tone="demo">DEMONSTRAÇÃO</Badge>;
