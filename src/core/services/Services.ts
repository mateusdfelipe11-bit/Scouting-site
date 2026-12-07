import type {
  CollectionName,
  Event,
  Incident,
  MatchPlan,
  MatchResult,
  NewEntity,
  ReliabilityRating,
  Match,
  MatchAction,
  MatchScoutReport,
  PitScoutReport,
  Scout,
  SeasonConfig,
  Team,
  UUID,
} from '../domain/types.ts';
import type { LiveChange, LiveData } from './liveData.ts';
import type { EventDashboard } from './dashboard.ts';
import type { PitPhoto } from '../repositories/Repository.ts';
import type { SyncStatus } from '../sync/SyncGateway.ts';
import type { Alliance, AssignmentSummary, MatchBoard, Plan } from './assignments.ts';
import type { ImportSummary } from './backup.ts';
import type { RecordActionInput, ReportHistory, ScoutingSession, ScoutTask } from './liveScouting.ts';
import type { AssignmentDraft } from './assignments.ts';
import type { Briefing, MatchAnalysis, PlanText, TeamProfile } from './intelligence.ts';
import type { EventOverview } from './overview.ts';
import type { Preferences } from './preferences.ts';
import type { ResultInput } from './results.ts';
import type { PitForm, PitTarget } from './pitScouting.ts';

export interface LiveScoutingServices {
  listEvents(): Promise<Event[]>;
  listMatches(eventId: UUID): Promise<Match[]>;
  listScouts(): Promise<Scout[]>;
  listSeasonConfigs(): Promise<SeasonConfig[]>;
  importSeasonConfig(json: string): Promise<SeasonConfig>;
  getMatchBoard(matchId: UUID): Promise<MatchBoard>;
  listAssignmentSummary(eventId: UUID): Promise<AssignmentSummary[]>;
  latestAssignmentLocation(): Promise<{ eventId: UUID; matchId: UUID } | null>;
  readAssignmentDraft(matchId: UUID): Promise<AssignmentDraft | null>;
  writeAssignmentDraft(matchId: UUID, draft: AssignmentDraft | null): Promise<void>;
  saveMatchAssignments(matchId: UUID, plan: Plan): Promise<void>;
  /** Scout que usa este aparelho (preferência local; não é exportada). */
  getCurrentScoutId(): Promise<string | undefined>;
  setCurrentScoutId(scoutId: UUID): Promise<void>;
  listScoutTasks(scoutId: UUID): Promise<ScoutTask[]>;
  openSession(assignmentId: UUID): Promise<ScoutingSession>;
  recordAction(input: RecordActionInput): Promise<MatchAction>;
  undoAction(actionId: UUID, undoneAt: string): Promise<MatchAction>;
  saveNotes(reportId: UUID, notes: string): Promise<void>;
  updateLiveData(reportId: UUID, change: LiveChange): Promise<LiveData>;
  endSession(reportId: UUID): Promise<MatchScoutReport>;
  startNewSession(reportId: UUID): Promise<MatchScoutReport>;
  listHistory(eventId: UUID): Promise<ReportHistory[]>;
  syncStatus(): SyncStatus;
}

export interface OverviewServices {
  getEventOverview(eventId: UUID): Promise<EventOverview>;
  listTeams(): Promise<Team[]>;
  addTeam(number: number, name: string): Promise<Team>;
  setEventCode(eventId: UUID, code: string): Promise<void>;
  saveResult(matchId: UUID, input: ResultInput): Promise<MatchResult>;
}

export interface IntelligenceServices {
  getTeamProfile(teamId: UUID, eventId: UUID | undefined, year?: number): Promise<TeamProfile>;
  getMatchAnalysis(matchId: UUID): Promise<MatchAnalysis>;
  /** Única operação que usa a internet; só roda quando o usuário pede. */
  refreshEpa(teamNumbers: number[], year: number): Promise<void>;
  addRating(input: NewEntity<ReliabilityRating>): Promise<ReliabilityRating>;
  addIncident(input: NewEntity<Incident>): Promise<Incident>;
  getBriefing(matchId: UUID, alliance: Alliance): Promise<Briefing>;
  findPlan(matchId: UUID, alliance: Alliance): Promise<MatchPlan | undefined>;
  savePlan(matchId: UUID, alliance: Alliance, text: PlanText): Promise<MatchPlan>;
}

export interface PitServices {
  find(eventId: UUID, teamId: UUID): Promise<PitScoutReport | undefined>;
  list(eventId: UUID): Promise<PitScoutReport[]>;
  save(target: PitTarget, form: PitForm): Promise<PitScoutReport>;
  /** Relatório deste aparelho, o único que pode receber fotos. */
  photoReportId(eventId: UUID, teamId: UUID): Promise<UUID | undefined>;
  addPhoto(photo: Omit<PitPhoto, 'createdAt'>): Promise<void>;
  listPhotos(reportId: UUID): Promise<PitPhoto[]>;
}

export interface DashboardServices {
  get(eventId: UUID): Promise<EventDashboard>;
}

export interface PreferenceServices {
  get(): Promise<Preferences>;
  update(changes: Partial<Pick<Preferences, 'theme' | 'motion' | 'activeEventId'>>): Promise<Preferences>;
}

/** O que a interface pode pedir à aplicação. */
export interface Services {
  getDeviceId(): Promise<string>;
  getCounts(): Promise<Record<CollectionName, number>>;
  exportJson(): Promise<string>;
  importJson(json: string): Promise<ImportSummary>;
  /** Grava registros marcados como DEMONSTRAÇÃO; repetir não duplica. */
  loadDemoData(): Promise<ImportSummary>;
  liveScouting: LiveScoutingServices;
  overview: OverviewServices;
  intelligence: IntelligenceServices;
  pit: PitServices;
  preferences: PreferenceServices;
  dashboard: DashboardServices;
}
