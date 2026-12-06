/**
 * Rascunhos de formulário que sobrevivem à troca de tela. Enquanto existir
 * algum, recarregar ou fechar a página pede confirmação, mesmo em outra tela.
 */
const pending = new Set<string>();

if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', (event) => {
    if (pending.size) event.preventDefault();
  });
}

export const hasDrafts = () => pending.size > 0;

export function createDrafts<T>(scope: string) {
  const values = new Map<string, T>();
  return {
    get: (key: string) => values.get(key),
    set(key: string, value: T) {
      values.set(key, value);
      pending.add(`${scope}:${key}`);
    },
    clear(key: string) {
      values.delete(key);
      pending.delete(`${scope}:${key}`);
    },
  };
}
