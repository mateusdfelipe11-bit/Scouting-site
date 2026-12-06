import { MODULES } from '@/shared/config/modules.ts';
import { Icon } from '@/shared/ui/Icon.tsx';
import { useHashRoute } from '@/shared/lib/useHashRoute.ts';

const ITEMS = [
  { slug: 'painel', short: 'Painel' },
  ...MODULES,
  { slug: 'configuracoes', short: 'Config.' },
];

export function AppNav() {
  const slug = useHashRoute().split('/')[0] ?? '';
  return (
    <nav
      aria-label="Principal"
      className="sticky top-0 z-10 -mx-4 mb-4 flex gap-1 overflow-x-auto border-b border-line bg-bg/90 px-4 py-2 backdrop-blur"
    >
      {ITEMS.map((item) => (
        <a
          key={item.slug}
          href={`#/${item.slug}`}
          aria-current={slug === item.slug ? 'page' : undefined}
          className={`sb-press flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm whitespace-nowrap focus-visible:outline-2 focus-visible:outline-gold ${
            slug === item.slug ? 'bg-brand font-semibold text-on-brand' : 'text-soft hover:bg-surface-2'
          }`}
        >
          <Icon name={item.slug} className="h-4 w-4" />
          {item.short}
        </a>
      ))}
    </nav>
  );
}
