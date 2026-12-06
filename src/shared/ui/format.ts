/** Ausência de dado é sempre "—", nunca zero. */
export const num = (value: number | undefined, digits = 1) =>
  value === undefined ? '—' : value.toLocaleString('pt-BR', { maximumFractionDigits: digits });

export const dateTime = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
