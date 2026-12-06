import { AppearanceSync } from '@/features/settings/AppearanceSync.tsx';
import { HomePage } from '@/features/home/HomePage.tsx';
import { useHashRoute } from '@/shared/lib/useHashRoute.ts';
import { usePwaStore } from './providers/pwaStore.ts';
import { AppNav } from './router/AppNav.tsx';
import { AppRouter } from './router/AppRouter.tsx';

function PwaNotices() {
  const { offlineReady, needRefresh, update } = usePwaStore();
  return (
    <>
      {offlineReady && <span className="text-sm text-ok">Pronto para uso offline</span>}
      {needRefresh && (
        <button type="button" className="cursor-pointer text-sm text-warn underline" onClick={update}>
          Nova versão disponível — atualizar
        </button>
      )}
    </>
  );
}

export function App() {
  const route = useHashRoute();
  const module = route.split('/')[0] ?? '';
  // A tela de registro da partida entra sem animação, para não atrasar o scout.
  const animate = !route.startsWith('match-scouting/scout/');

  return (
    <>
      <AppearanceSync />
      {module === '' ? (
        <HomePage notices={<PwaNotices />} />
      ) : (
        <div className="mx-auto max-w-5xl p-4">
          <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <a href="#/" className="flex items-center gap-2" aria-label="SBSS — tela inicial">
              <span className="rounded-lg bg-white p-0.5 shadow">
                <img src="./brand/steel-bulls-escudo.jpg" alt="" width={32} height={38} className="h-9 w-auto" />
              </span>
              <span className="leading-tight">
                <span className="sb-display block text-lg text-brand">SBSS</span>
                <span className="block text-xs text-muted">Steel Bulls · FRC 9460</span>
              </span>
            </a>
            <span className="flex flex-wrap items-center gap-3">
              <PwaNotices />
            </span>
          </header>
          <AppNav />
          <main key={module} className={animate ? 'sb-page' : ''}>
            <AppRouter />
          </main>
        </div>
      )}
    </>
  );
}
