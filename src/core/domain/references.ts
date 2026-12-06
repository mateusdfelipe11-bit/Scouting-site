import type { CollectionName, EntityMap, UUID } from './types.ts';

export interface Reference {
  field: string;
  collection: CollectionName;
  id: UUID;
}

type Extractors = { [K in CollectionName]: (entity: EntityMap[K]) => Reference[] };

const ref = (field: string, collection: CollectionName, id: UUID): Reference => ({ field, collection, id });

const optional = (field: string, collection: CollectionName, id: UUID | undefined) =>
  id ? [ref(field, collection, id)] : [];

const EXTRACTORS: Extractors = {
  matchResults: (x) => [ref('eventId', 'events', x.eventId), ref('matchId', 'matches', x.matchId)],
  reliabilityRatings: (x) => [
    ref('teamId', 'teams', x.teamId),
    ...optional('eventId', 'events', x.eventId),
    ...optional('scoutId', 'scouts', x.scoutId),
  ],
  incidents: (x) => [
    ref('teamId', 'teams', x.teamId),
    ...optional('eventId', 'events', x.eventId),
    ...optional('matchId', 'matches', x.matchId),
    ...optional('scoutId', 'scouts', x.scoutId),
  ],
  matchPlans: (x) => [ref('eventId', 'events', x.eventId), ref('matchId', 'matches', x.matchId)],
  events: () => [],
  teams: () => [],
  scouts: () => [],
  seasonConfigs: () => [],
  matchActions: (a) => [
    ref('reportId', 'matchScoutReports', a.reportId),
    ref('eventId', 'events', a.eventId),
    ref('matchId', 'matches', a.matchId),
    ref('teamId', 'teams', a.teamId),
    ref('scoutId', 'scouts', a.scoutId),
  ],
  matches: (m) => [
    ref('eventId', 'events', m.eventId),
    ...[...m.redTeamIds, ...m.blueTeamIds].map((id) => ref('teamIds', 'teams', id)),
  ],
  scoutAssignments: (a) => [
    ref('eventId', 'events', a.eventId),
    ref('scoutId', 'scouts', a.scoutId),
    ref('teamId', 'teams', a.teamId),
    ...(a.matchId ? [ref('matchId', 'matches', a.matchId)] : []),
  ],
  matchScoutReports: (r) => [
    ref('eventId', 'events', r.eventId),
    ref('matchId', 'matches', r.matchId),
    ref('teamId', 'teams', r.teamId),
    ref('scoutId', 'scouts', r.scoutId),
  ],
  pitScoutReports: (r) => [
    ref('eventId', 'events', r.eventId),
    ref('teamId', 'teams', r.teamId),
    ref('scoutId', 'scouts', r.scoutId),
  ],
};

export function referencesOf<K extends CollectionName>(collection: K, entity: EntityMap[K]): Reference[] {
  return EXTRACTORS[collection](entity);
}
