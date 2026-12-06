import { createContext, useContext } from 'react';
import type { Services } from '../../core/services/Services.ts';

export const ServicesContext = createContext<Services | null>(null);

export function useServices(): Services {
  const services = useContext(ServicesContext);
  if (!services) throw new Error('ServicesContext não configurado');
  return services;
}
