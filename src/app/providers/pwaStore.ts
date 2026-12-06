import { registerSW } from 'virtual:pwa-register';
import { create } from 'zustand';

interface PwaState {
  offlineReady: boolean;
  needRefresh: boolean;
  update: () => void;
}

export const usePwaStore = create<PwaState>(() => ({ offlineReady: false, needRefresh: false, update: () => {} }));

export function registerPwa() {
  const updateServiceWorker = registerSW({
    onOfflineReady: () => usePwaStore.setState({ offlineReady: true }),
    onNeedRefresh: () => usePwaStore.setState({ needRefresh: true }),
  });
  usePwaStore.setState({ update: () => void updateServiceWorker(true) });
}
