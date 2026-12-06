import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ServicesContext } from '@/shared/lib/services.ts';
import { App } from './App.tsx';
import { registerPwa } from './providers/pwaStore.ts';
import { createAppServices } from './providers/services.ts';
import './styles/index.css';

const services = createAppServices();

// 'always': os dados são locais; o padrão do TanStack Query pausaria sem internet.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: { networkMode: 'always', retry: false },
    mutations: { networkMode: 'always' },
  },
});

registerPwa();
// Pede ao navegador para não descartar o IndexedDB sob pressão de espaço.
void navigator.storage?.persist?.();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ServicesContext.Provider value={services}>
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
    </ServicesContext.Provider>
  </StrictMode>,
);
