/** `funcional`: grava dados. `planejado`: ainda sem função. `demo`: parte ilustrativa fixa. */
export type ModuleKind = 'funcional' | 'planejado' | 'demo';

export interface ModuleDefinition {
  slug: string;
  title: string;
  short: string;
  description: string;
  kind: ModuleKind;
}

export const MODULES: readonly ModuleDefinition[] = [
  { slug: 'event-center', title: 'Event Center', short: 'Evento', description: 'Calendário, equipes e resultados', kind: 'funcional' },
  { slug: 'team-intelligence', title: 'Team Intelligence', short: 'Equipes', description: 'Médias, EPA e confiabilidade', kind: 'funcional' },
  { slug: 'match-scouting', title: 'Live Match Scouting', short: 'Match', description: 'Registrar as partidas ao vivo', kind: 'funcional' },
  { slug: 'pit-scouting', title: 'Pit Scouting', short: 'Pit', description: 'Entrevista guiada e fotos', kind: 'funcional' },
  { slug: 'match-briefing', title: 'Match Briefing', short: 'Briefing', description: 'Aliados, adversários e plano', kind: 'funcional' },
  { slug: 'department', title: 'Department Management', short: 'Gestão', description: 'Membros, áreas e tarefas', kind: 'demo' },
];

export const KIND_LABEL: Record<ModuleKind, string> = {
  funcional: 'Funcional',
  planejado: 'Planejado',
  demo: 'Demonstração',
};
