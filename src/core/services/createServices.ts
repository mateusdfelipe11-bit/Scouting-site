import type { Services } from './Services.ts';
import { COLLECTIONS, type CollectionName } from '../domain/types.ts';
import type { AppStore } from '../repositories/Repository.ts';
import { notConfiguredSync } from '../sync/SyncGateway.ts';
import {
  draftLocation,
  getMatchBoard,
  latestAssignmentLocation,
  listAssignmentSummary,
  readAssignmentDraft,
  saveMatchAssignments,
  writeAssignmentDraft,
} from './assignments.ts';
import type { FetchLike } from '../external/statbotics.ts';
import { updateLiveData } from './liveData.ts';
import { getEventDashboard } from './dashboard.ts';
import { refreshSnapshot } from './epa.ts';
import * as intel from './intelligence.ts';
import { readPreferences, updatePreferences } from './preferences.ts';
import { saveResult } from './results.ts';
import { exportBackup, importBackup } from './backup.ts';
import { buildDemoBackup } from './demoData.ts';
import { getDeviceId } from './deviceIdentity.ts';
import * as live from './liveScouting.ts';
import * as overview from './overview.ts';
import * as pit from './pitScouting.ts';
import { importSeasonConfig } from './seasonConfig.ts';

const CURRENT_SCOUT_KEY = 'currentScoutId';

const browserFetch: FetchLike = (url, init) => fetch(url, init);

export function createServices(store: AppStore, fetcher: FetchLike = browserFetch): Services {
  return {
    getDeviceId: () => getDeviceId(store.meta),
    getCounts: () =>
      store.transaction('readonly', async () => {
        const entries: [CollectionName, number][] = [];
        for (const name of COLLECTIONS) entries.push([name, await store.repositories[name].count()]);
        return Object.fromEntries(entries) as Record<CollectionName, number>;
      }),
    exportJson: async () => {
      const backup = await exportBackup(store, await getDeviceId(store.meta));
      return JSON.stringify(backup, null, 2);
    },
    importJson: (json) => importBackup(store, json),
    loadDemoData: () => importBackup(store, JSON.stringify(buildDemoBackup())),
    overview: {
      getEventOverview: (eventId) => overview.getEventOverview(store, eventId),
      listTeams: () => overview.listTeams(store),
      addTeam: (number, name) => overview.addTeam(store, number, name),
      setEventCode: (eventId, code) => overview.setEventCode(store, eventId, code),
      saveResult: (matchId, input) => saveResult(store, matchId, input),
    },
    intelligence: {
      getTeamProfile: (teamId, eventId, year) => intel.getTeamProfile(store, teamId, eventId, year),
      getMatchAnalysis: (matchId) => intel.getMatchAnalysis(store, matchId),
      refreshEpa: async (teamNumbers, year) => {
        const failures: string[] = [];
        // Uma equipe por vez, para não sobrecarregar um serviço mantido por voluntários.
        for (const number of teamNumbers) {
          try {
            await refreshSnapshot(store.meta, fetcher, number, year);
          } catch (error) {
            failures.push(`${number}: ${error instanceof Error ? error.message : String(error)}`);
          }
        }
        if (failures.length) throw new Error(failures.join(' | '));
      },
      addRating: (input) => intel.addRating(store, input),
      addIncident: (input) => intel.addIncident(store, input),
      getBriefing: (matchId, alliance) => intel.getBriefing(store, matchId, alliance),
      findPlan: (matchId, alliance) => intel.findPlan(store, matchId, alliance),
      savePlan: (matchId, alliance, text) => intel.savePlan(store, matchId, alliance, text),
    },
    dashboard: { get: (eventId) => getEventDashboard(store, eventId) },
    preferences: {
      get: () => readPreferences(store.meta),
      update: (changes) => updatePreferences(store.meta, changes),
    },
    pit: {
      find: async (eventId, teamId) => pit.findPitReport(store, eventId, teamId, await getDeviceId(store.meta)),
      list: (eventId) => pit.listPitReports(store, eventId),
      save: async (target, form) => pit.savePitReport(store, target, form, await getDeviceId(store.meta)),
      photoReportId: async (eventId, teamId) =>
        pit.photoReportId(store, eventId, teamId, await getDeviceId(store.meta)),
      addPhoto: (photo) => pit.addPitPhoto(store, photo),
      listPhotos: (reportId) => pit.listPitPhotos(store, reportId),
    },
    liveScouting: {
      listEvents: async () => (await store.repositories.events.list()).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      listMatches: async (eventId) =>
        (await store.repositories.matches.findBy('eventId', eventId)).sort(live.compareMatches),
      listScouts: async () => (await store.repositories.scouts.list()).sort((a, b) => a.name.localeCompare(b.name)),
      listSeasonConfigs: () => store.repositories.seasonConfigs.list(),
      importSeasonConfig: (json) => importSeasonConfig(store, json),
      getMatchBoard: (matchId) => getMatchBoard(store, matchId),
      listAssignmentSummary: async (eventId) =>
        (await listAssignmentSummary(store, eventId)).sort((a, b) => live.compareMatches(a.match, b.match)),
      latestAssignmentLocation: async () =>
        (await draftLocation(store, store.meta)) ?? latestAssignmentLocation(store),
      readAssignmentDraft: (matchId) => readAssignmentDraft(store.meta, matchId),
      writeAssignmentDraft: (matchId, draft) => writeAssignmentDraft(store.meta, matchId, draft),
      endSession: (reportId) => live.endSession(store, reportId),
      startNewSession: (reportId) => live.startNewSession(store, reportId),
      saveMatchAssignments: async (matchId, plan) => {
        await saveMatchAssignments(store, matchId, plan);
        await writeAssignmentDraft(store.meta, matchId, null);
      },
      getCurrentScoutId: () => store.meta.get(CURRENT_SCOUT_KEY),
      setCurrentScoutId: (scoutId) => store.meta.set(CURRENT_SCOUT_KEY, scoutId),
      listScoutTasks: (scoutId) => live.listScoutTasks(store, scoutId),
      // O id do dispositivo é lido antes: a tabela meta fica fora da transação.
      openSession: async (assignmentId) => live.openSession(store, assignmentId, await getDeviceId(store.meta)),
      recordAction: (input) => live.recordAction(store, input),
      undoAction: (actionId, undoneAt) => live.undoAction(store, actionId, undoneAt),
      saveNotes: (reportId, notes) => live.saveNotes(store, reportId, notes),
      updateLiveData: (reportId, change) => updateLiveData(store, reportId, change),
      listHistory: (eventId) => live.listHistory(store, eventId),
      syncStatus: () => notConfiguredSync.status(),
    },
  };
}
