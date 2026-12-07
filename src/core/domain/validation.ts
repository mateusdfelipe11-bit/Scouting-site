import { isUuid } from '../../shared/lib/ids.ts';
import {
  ASSIGNMENT_STATUSES,
  ASSIGNMENT_TYPES,
  INCIDENT_CATEGORIES,
  MATCH_LEVELS,
  PHASES,
  REPORT_STATUSES,
  SCOUT_ROLES,
  type CollectionName,
} from './types.ts';

type Check = (value: unknown) => boolean;
interface Field {
  check: Check;
  optional?: boolean;
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const isJson: Check = (v) => {
  if (v === null || typeof v === 'string' || typeof v === 'boolean') return true;
  if (typeof v === 'number') return Number.isFinite(v);
  if (Array.isArray(v)) return v.every(isJson);
  return isObject(v) && Object.getPrototypeOf(v) === Object.prototype && Object.values(v).every(isJson);
};

const req = (check: Check): Field => ({ check });
const opt = (check: Check): Field => ({ check, optional: true });

const str: Check = (v) => typeof v === 'string';
const text: Check = (v) => typeof v === 'string' && v.trim().length > 0;
const positiveInt: Check = (v) => Number.isInteger(v) && (v as number) > 0;
const bool: Check = (v) => typeof v === 'boolean';
const iso: Check = (v) =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(v) && !Number.isNaN(Date.parse(v));
const uuid: Check = isUuid;
const uuidList: Check = (v) => Array.isArray(v) && v.every(isUuid);
const oneOf =
  (values: readonly string[]): Check =>
  (v) =>
    typeof v === 'string' && values.includes(v);
const jsonObject: Check = (v) => isObject(v) && isJson(v);

const int: Check = (v) => Number.isInteger(v);

const actionList: Check = (v) =>
  Array.isArray(v) &&
  v.length > 0 &&
  v.every(
    (a) =>
      isObject(a) &&
      Object.keys(a).every((k) => ['key', 'label', 'points', 'group', 'phase'].includes(k)) &&
      text(a['key']) &&
      text(a['label']) &&
      int(a['points']) &&
      (a['group'] === undefined || str(a['group'])) &&
      (a['phase'] === undefined || (PHASES as readonly unknown[]).includes(a['phase'])),
  ) &&
  new Set(v.map((a) => (a as Record<string, unknown>)['key'])).size === v.length;

const percent: Check = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100;
const startPositionList: Check = (v) =>
  Array.isArray(v) &&
  v.length > 0 &&
  v.every(
    (p) =>
      isObject(p) &&
      Object.keys(p).every((k) => ['key', 'label', 'x', 'y'].includes(k)) &&
      text(p['key']) &&
      text(p['label']) &&
      percent(p['x']) &&
      percent(p['y']),
  ) &&
  new Set(v.map((p) => (p as Record<string, unknown>)['key'])).size === v.length;

const score: Check = (v) => Number.isInteger(v) && (v as number) >= 0;
const rating: Check = (v) => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 5;

const base = { id: req(uuid), createdAt: req(iso), updatedAt: req(iso) };
const report = {
  ...base,
  eventId: req(uuid),
  teamId: req(uuid),
  scoutId: req(uuid),
  deviceId: req(uuid),
  status: req(oneOf(REPORT_STATUSES)),
  formVersion: req(text),
  data: req(jsonObject),
  notes: opt(str),
};

const SCHEMAS: Record<CollectionName, Record<string, Field>> = {
  matchResults: {
    ...base,
    eventId: req(uuid),
    matchId: req(uuid),
    redScore: req(score),
    blueScore: req(score),
    redAuto: opt(score),
    blueAuto: opt(score),
    redTeleop: opt(score),
    blueTeleop: opt(score),
  },
  reliabilityRatings: {
    ...base,
    teamId: req(uuid),
    score: req(rating),
    justification: req(text),
    eventId: opt(uuid),
    scoutId: opt(uuid),
  },
  incidents: {
    ...base,
    teamId: req(uuid),
    category: req(oneOf(INCIDENT_CATEGORIES)),
    description: req(text),
    eventId: opt(uuid),
    matchId: opt(uuid),
    scoutId: opt(uuid),
  },
  matchPlans: {
    ...base,
    eventId: req(uuid),
    matchId: req(uuid),
    alliance: req(oneOf(['red', 'blue'])),
    strengths: req(str),
    limitations: req(str),
    risks: req(str),
    priorities: req(str),
    strategy: req(str),
  },
  events: {
    ...base,
    name: req(text),
    season: req(text),
    code: opt(str),
    location: opt(str),
    startDate: opt(str),
    endDate: opt(str),
  },
  teams: { ...base, number: req(positiveInt), name: req(text), city: opt(str), country: opt(str) },
  matches: {
    ...base,
    eventId: req(uuid),
    level: req(oneOf(MATCH_LEVELS)),
    number: req(positiveInt),
    redTeamIds: req(uuidList),
    blueTeamIds: req(uuidList),
    scheduledAt: opt(iso),
  },
  scouts: { ...base, name: req(text), role: req(oneOf(SCOUT_ROLES)), active: req(bool) },
  seasonConfigs: { ...base, season: req(text), version: req(positiveInt), actions: req(actionList), startPositions: opt(startPositionList) },
  matchActions: {
    ...base,
    reportId: req(uuid),
    eventId: req(uuid),
    matchId: req(uuid),
    teamId: req(uuid),
    scoutId: req(uuid),
    deviceId: req(uuid),
    actionKey: req(text),
    label: req(text),
    points: req(int),
    phase: opt(oneOf(PHASES)),
    sequence: req(positiveInt),
    occurredAt: req(iso),
    undoneAt: opt(iso),
  },
  matchScoutReports: {
    ...report,
    matchId: req(uuid),
    // Opcionais: relatórios anteriores às sessões não têm estes campos.
    assignmentId: opt(uuid),
    sessionNumber: opt(positiveInt),
    endedAt: opt(iso),
  },
  pitScoutReports: report,
  scoutAssignments: {
    ...base,
    eventId: req(uuid),
    scoutId: req(uuid),
    teamId: req(uuid),
    type: req(oneOf(ASSIGNMENT_TYPES)),
    status: req(oneOf(ASSIGNMENT_STATUSES)),
    matchId: opt(uuid),
  },
};

/** Retorna a lista de problemas; vazia quando o registro é válido. */
export function validateEntity(collection: CollectionName, value: unknown): string[] {
  if (!isObject(value)) return ['registro não é um objeto'];
  const schema = SCHEMAS[collection];
  const issues: string[] = [];

  for (const [name, field] of Object.entries(schema)) {
    const current = value[name];
    if (current === undefined) {
      if (!field.optional) issues.push(`campo obrigatório ausente: ${name}`);
    } else if (!field.check(current)) {
      issues.push(`valor inválido em: ${name}`);
    }
  }
  for (const name of Object.keys(value)) {
    if (!Object.hasOwn(schema, name)) issues.push(`campo desconhecido: ${name}`);
  }
  if (collection === 'scoutAssignments' && value['type'] === 'match' && value['matchId'] === undefined) {
    issues.push('atribuição de partida sem matchId');
  }
  return issues;
}

export class ValidationError extends Error {
  readonly issues: string[];
  constructor(message: string, issues: string[]) {
    super(`${message}: ${issues.slice(0, 5).join('; ')}${issues.length > 5 ? ` (+${issues.length - 5})` : ''}`);
    this.name = 'ValidationError';
    this.issues = issues;
  }
}
