import { PageHeader } from '@/shared/ui/PageHeader.tsx';
import { CoordinatorTab } from './CoordinatorTab.tsx';
import { HistoryTab } from './HistoryTab.tsx';
import { ScoutingScreen } from './ScoutingScreen.tsx';
import { ScoutTab } from './ScoutTab.tsx';

const TABS = [
  { path: 'scout', label: 'Scout' },
  { path: 'coordenacao', label: 'Coordenação' },
  { path: 'historico', label: 'Histórico' },
] as const;

/** `segments`: parte da rota depois de "match-scouting". */
export function LiveScoutingPage({ segments }: { segments: string[] }) {
  const [tab = 'scout', first, second] = segments;
  if (tab === 'scout' && first) return <ScoutingScreen key={first} assignmentId={first} />;

  return (
    <div className="space-y-4">
      <PageHeader title="Live Match Scouting" icon="match-scouting" description="1. Coordenação distribui os robôs · 2. Cada scout registra · 3. Confira o histórico." />
      <nav aria-label="Live Match Scouting" className="flex gap-2">
        {TABS.map(({ path, label }) => (
          <a
            key={path}
            href={`#/match-scouting/${path}`}
            aria-current={tab === path ? 'page' : undefined}
            className={`sb-press rounded-lg px-4 py-2 ${tab === path ? 'bg-brand text-on-brand' : 'border border-line-strong'}`}
          >
            {label}
          </a>
        ))}
      </nav>
      {tab === 'coordenacao' ? (
        <CoordinatorTab eventId={first} matchId={second} />
      ) : tab === 'historico' ? (
        <HistoryTab eventId={first} />
      ) : (
        <ScoutTab />
      )}
    </div>
  );
}
