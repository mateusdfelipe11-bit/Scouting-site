/** A seleção fica na URL para sobreviver ao F5. */
export function navigate(...segments: string[]) {
  window.location.hash = `/${segments.filter(Boolean).join('/')}`;
}
