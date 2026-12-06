/** Abas como links: a aba escolhida fica na URL e sobrevive ao F5. */
export function Tabs({ tabs, active, href }: { tabs: readonly (readonly [string, string])[]; active: string; href: (id: string) => string }) {
  return (
    <nav className="flex flex-wrap gap-2">
      {tabs.map(([id, label]) => (
        <a
          key={id}
          href={href(id)}
          aria-current={id === active ? 'page' : undefined}
          className={`sb-press rounded-lg px-3 py-2 text-sm font-medium ${id === active ? 'bg-brand text-on-brand' : 'border border-line-strong hover:border-brand'}`}
        >
          {label}
        </a>
      ))}
    </nav>
  );
}
