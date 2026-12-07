export type UUID = string;
/** Data e hora ISO 8601 em UTC. */
export type IsoDateTime = string;

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

export interface BaseEntity {
  id: UUID;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

export interface Event extends BaseEntity {
  name: string;
  season: string;
  code?: string;
  location?: string;
  startDate?: string;
  endDate?: string;
}

export interface Team extends BaseEntity {
  number: number;
  name: string;
  city?: string;
  country?: string;
}

export const MATCH_LEVELS = ['practice', 'qualification', 'playoff'] as const;
export type MatchLevel = (typeof MATCH_LEVELS)[number];

export interface Match extends BaseEntity {
  eventId: UUID;
  level: MatchLevel;
  number: number;
  /** Sem tamanho fixo de aliança: depende do programa e da temporada. */
  redTeamIds: UUID[];
  blueTeamIds: UUID[];
  scheduledAt?: IsoDateTime;
}

export const SCOUT_ROLES = ['scout', 'lead'] as const;
export type ScoutRole = (typeof SCOUT_ROLES)[number];

export interface Scout extends BaseEntity {
  name: string;
  role: ScoutRole;
  active: boolean;
}

export const REPORT_STATUSES = ['draft', 'submitted'] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

interface ScoutReportBase extends BaseEntity {
  eventId: UUID;
  teamId: UUID;
  scoutId: UUID;
  /** Dispositivo onde o relatório foi criado. */
  deviceId: UUID;
  status: ReportStatus;
  /** Versão do formulário que gerou `data`. */
  formVersion: string;
  /** Respostas específicas da temporada; a fundação não conhece os campos. */
  data: { [key: string]: JsonValue };
  notes?: string;
}

/** Cada relatório de partida é uma sessão de scouting. */
export interface MatchScoutReport extends ScoutReportBase {
  matchId: UUID;
  assignmentId?: UUID;
  /** 1, 2, 3… por (partida, equipe, scout, dispositivo); não depende do relógio. */
  sessionNumber?: number;
  /** Preenchido ao encerrar; sessão encerrada não muda mais. */
  endedAt?: IsoDateTime;
}

export type PitScoutReport = ScoutReportBase;

export const ASSIGNMENT_TYPES = ['match', 'pit'] as const;
export type AssignmentType = (typeof ASSIGNMENT_TYPES)[number];
export const ASSIGNMENT_STATUSES = ['pending', 'completed', 'cancelled'] as const;
export type AssignmentStatus = (typeof ASSIGNMENT_STATUSES)[number];

export interface ScoutAssignment extends BaseEntity {
  eventId: UUID;
  scoutId: UUID;
  teamId: UUID;
  type: AssignmentType;
  status: AssignmentStatus;
  /** Obrigatório quando `type` é "match". */
  matchId?: UUID;
}

export const PHASES = ['auto', 'teleop', 'endgame'] as const;
export type Phase = (typeof PHASES)[number];

export interface ActionDefinition {
  /** Identificador estável, gravado em cada registro. */
  key: string;
  label: string;
  /** Pontos inteiros; 0 para ações que não pontuam. */
  points: number;
  /** Título opcional para agrupar botões. */
  group?: string;
  /** Fase da partida; sem ela os pontos entram só no total. */
  phase?: Phase;
}

/**
 * Posição inicial possível no campo. `x` e `y` são porcentagens (0 a 100) sobre um
 * retângulo simplificado do campo; a fundação não conhece o layout de nenhuma temporada.
 */
export interface StartPosition {
  key: string;
  label: string;
  x: number;
  y: number;
}

/** Configuração imutável: para alterar, publique uma `version` maior. */
export interface SeasonConfig extends BaseEntity {
  /** Deve ser igual a `Event.season`. */
  season: string;
  version: number;
  actions: ActionDefinition[];
  /** Opcional: sem ela, o app não mostra o campo nem pergunta a posição inicial. */
  startPositions?: StartPosition[];
}

/** Um toque de pontuação. Nunca é apagado: desfazer preenche `undoneAt`. */
export interface MatchAction extends BaseEntity {
  reportId: UUID;
  eventId: UUID;
  matchId: UUID;
  teamId: UUID;
  scoutId: UUID;
  deviceId: UUID;
  actionKey: string;
  /** Rótulo e pontos copiados da configuração no momento do toque. */
  label: string;
  points: number;
  phase?: Phase;
  /** Ordem dentro do relatório; independe do relógio. */
  sequence: number;
  /** Horário do dispositivo no momento do toque. */
  occurredAt: IsoDateTime;
  undoneAt?: IsoDateTime;
}

/** Resultado oficial digitado pela equipe. Pontuação é sempre da ALIANÇA. */
export interface MatchResult extends BaseEntity {
  eventId: UUID;
  matchId: UUID;
  redScore: number;
  blueScore: number;
  redAuto?: number;
  blueAuto?: number;
  redTeleop?: number;
  blueTeleop?: number;
}

/** Avaliação humana; cada revisão é um novo registro (histórico). */
export interface ReliabilityRating extends BaseEntity {
  teamId: UUID;
  /** 1 muito ruim · 2 ruim · 3 regular · 4 boa · 5 excelente. */
  score: number;
  justification: string;
  eventId?: UUID;
  scoutId?: UUID;
}

export const INCIDENT_CATEGORIES = ['mechanical', 'electrical', 'stopped', 'recurring', 'lost_function', 'other'] as const;
export type IncidentCategory = (typeof INCIDENT_CATEGORIES)[number];

export interface Incident extends BaseEntity {
  teamId: UUID;
  category: IncidentCategory;
  description: string;
  eventId?: UUID;
  matchId?: UUID;
  scoutId?: UUID;
}

/** Plano escrito pela equipe para uma partida, do ponto de vista de uma aliança. */
export interface MatchPlan extends BaseEntity {
  eventId: UUID;
  matchId: UUID;
  alliance: 'red' | 'blue';
  strengths: string;
  limitations: string;
  risks: string;
  priorities: string;
  strategy: string;
}

export interface EntityMap {
  matchResults: MatchResult;
  reliabilityRatings: ReliabilityRating;
  incidents: Incident;
  matchPlans: MatchPlan;
  events: Event;
  teams: Team;
  matches: Match;
  scouts: Scout;
  seasonConfigs: SeasonConfig;
  matchActions: MatchAction;
  matchScoutReports: MatchScoutReport;
  pitScoutReports: PitScoutReport;
  scoutAssignments: ScoutAssignment;
}

export type CollectionName = keyof EntityMap;

/** Ordem em que as dependências são satisfeitas (pais antes dos filhos). */
export const COLLECTIONS = [
  'events',
  'teams',
  'scouts',
  'seasonConfigs',
  'matches',
  'scoutAssignments',
  'matchScoutReports',
  'matchActions',
  'pitScoutReports',
  'matchResults',
  'reliabilityRatings',
  'incidents',
  'matchPlans',
] as const satisfies readonly CollectionName[];

export type NewEntity<T extends BaseEntity> = Omit<T, keyof BaseEntity>;
