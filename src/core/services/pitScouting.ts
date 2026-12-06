import { isUuid } from '../../shared/lib/ids.ts';
import type { JsonValue, PitScoutReport, UUID } from '../domain/types.ts';
import type { AppStore, PitPhoto } from '../repositories/Repository.ts';

export const PIT_FORM_VERSION = 'pit-guiado-1';
export const MAX_PHOTO_BYTES = 8 * 1024 * 1024;

/** `unknown` (não sabe / não perguntou) é diferente de `none` (resposta negativa). */
export const PIT_STATES = ['unknown', 'answered', 'none'] as const;
export type PitState = (typeof PIT_STATES)[number];
/** Quem originou a informação: a equipe disse, ou o scout observou. */
export const PIT_SOURCES = ['team', 'scout'] as const;
export type PitSource = (typeof PIT_SOURCES)[number];

export interface PitAnswer {
  state: PitState;
  text: string;
  /** Vazio enquanto não houver resposta. */
  source: PitSource | '';
}

export const PIT_QUESTIONS = [
  { key: 'capabilities', label: 'O que o robô consegue fazer?', hint: 'Ações e tarefas do jogo, em poucas palavras.' },
  { key: 'collectHow', label: 'Como faz a coleta?', hint: 'Mecanismo ou técnica usada para pegar o que o jogo exige.' },
  { key: 'collectFrom', label: 'De onde faz a coleta?', hint: 'Locais ou posições de onde consegue coletar.' },
  { key: 'unusual', label: 'Tem alguma característica incomum?', hint: 'Algo que diferencia este robô dos demais.' },
  { key: 'limitations', label: 'Limitações identificadas', hint: 'Opcional. Só o que for relevante.' },
] as const;
export type PitQuestionKey = (typeof PIT_QUESTIONS)[number]['key'];

export interface PitMechanism {
  /** UUID: as fotos apontam para ele. */
  id: UUID;
  name: string;
  description: string;
  differential: string;
}

/** Campos da ficha antiga (pit-basico-2): preservados e exibidos, nunca perguntados. */
export const PIT_LEGACY_FIELDS = [
  { key: 'drivetrain', label: 'Drivetrain' },
  { key: 'intake', label: 'Intake' },
  { key: 'elevator', label: 'Elevator' },
  { key: 'endEffector', label: 'End Effector' },
  { key: 'mechanisms', label: 'Outros mecanismos' },
  { key: 'capabilities', label: 'Capacidades' },
  { key: 'limitations', label: 'Limitações' },
] as const;

export interface PitForm {
  robotName: string;
  answers: Record<PitQuestionKey, PitAnswer>;
  mechanisms: PitMechanism[];
  notes: string;
  /** Texto da ficha antiga, mantido como estava. */
  legacy: Record<string, string>;
}

export const emptyAnswer = (): PitAnswer => ({ state: 'unknown', text: '', source: '' });

export const emptyPitForm = (): PitForm => ({
  robotName: '',
  answers: Object.fromEntries(PIT_QUESTIONS.map((q) => [q.key, emptyAnswer()])) as Record<PitQuestionKey, PitAnswer>,
  mechanisms: [],
  notes: '',
  legacy: {},
});

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === 'string' ? v : '');

function parseAnswer(value: unknown): PitAnswer {
  if (!isRecord(value)) return emptyAnswer();
  const state = PIT_STATES.find((s) => s === value['state']) ?? 'unknown';
  const source = PIT_SOURCES.find((s) => s === value['source']) ?? '';
  return { state, text: str(value['text']), source };
}

function parseMechanisms(value: unknown): PitMechanism[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((m): PitMechanism[] =>
    isRecord(m) && isUuid(str(m['id']))
      ? [{ id: str(m['id']), name: str(m['name']), description: str(m['description']), differential: str(m['differential']) }]
      : [],
  );
}

/** Leitura tolerante: aceita fichas novas, antigas e dados importados mal formados. */
export function pitFormOf(report: PitScoutReport | undefined): PitForm {
  const form = emptyPitForm();
  if (!report) return form;
  const data = report.data;
  form.robotName = str(data['robotName']);
  const answers = isRecord(data['answers']) ? data['answers'] : {};
  for (const { key } of PIT_QUESTIONS) form.answers[key] = parseAnswer(answers[key]);
  form.mechanisms = parseMechanisms(data['mechanismList']);
  for (const { key } of PIT_LEGACY_FIELDS) {
    const value = data[key];
    if (typeof value === 'string' && value.trim()) form.legacy[key] = value;
  }
  form.notes = report.notes ?? '';
  return form;
}

/** Resposta sem texto não conta como respondida. */
export function normalizePitForm(form: PitForm): PitForm {
  const answers = { ...form.answers };
  for (const { key } of PIT_QUESTIONS) {
    const a = answers[key];
    const text = a.text.trim();
    if (a.state === 'answered' && text) answers[key] = { state: 'answered', text, source: a.source };
    else if (a.state === 'none') answers[key] = { state: 'none', text: '', source: a.source };
    else answers[key] = emptyAnswer();
  }
  return {
    robotName: form.robotName.trim(),
    answers,
    mechanisms: form.mechanisms.map((m) => ({
      id: m.id,
      name: m.name.trim(),
      description: m.description.trim(),
      differential: m.differential.trim(),
    })),
    notes: form.notes.trim(),
    legacy: form.legacy,
  };
}

export const pitFormIsEmpty = (form: PitForm): boolean =>
  !form.robotName &&
  !form.notes &&
  !form.mechanisms.length &&
  !Object.keys(form.legacy).length &&
  PIT_QUESTIONS.every((q) => form.answers[q.key].state === 'unknown');

export const SOURCE_LABEL: Record<PitSource, string> = {
  team: 'relatado pela equipe',
  scout: 'observado pelo scout',
};

/** Texto de uma resposta para leitura (perfil e briefing). */
export function describeAnswer(a: PitAnswer): string {
  if (a.state === 'unknown') return 'sem informação';
  const source = a.source ? ` (${SOURCE_LABEL[a.source]})` : '';
  return a.state === 'none' ? `nenhum/não${source}` : `${a.text}${source}`;
}

export interface PitSummary {
  robotName: string;
  answers: { key: PitQuestionKey; label: string; text: string; state: PitState }[];
  mechanisms: PitMechanism[];
  legacy: { key: string; label: string; value: string }[];
  notes: string;
}

export function summarizePit(report: PitScoutReport | undefined): PitSummary {
  const form = pitFormOf(report);
  return {
    robotName: form.robotName,
    answers: PIT_QUESTIONS.map((q) => ({
      key: q.key,
      label: q.label,
      text: describeAnswer(form.answers[q.key]),
      state: form.answers[q.key].state,
    })),
    mechanisms: form.mechanisms,
    legacy: PIT_LEGACY_FIELDS.flatMap((f) => (form.legacy[f.key] ? [{ key: f.key, label: f.label, value: form.legacy[f.key]! }] : [])),
    notes: form.notes,
  };
}

export interface PitTarget {
  eventId: UUID;
  teamId: UUID;
  scoutId: UUID;
}

/** Um relatório por (evento, equipe, dispositivo); salvar de novo atualiza. */
export function savePitReport(store: AppStore, target: PitTarget, input: PitForm, deviceId: UUID): Promise<PitScoutReport> {
  const r = store.repositories;
  const form = normalizePitForm(input);
  if (pitFormIsEmpty(form)) return Promise.reject(new Error('Preencha ao menos um campo'));
  if (form.mechanisms.some((m) => !m.name)) return Promise.reject(new Error('Dê um nome a cada mecanismo'));
  if (form.mechanisms.some((m) => !isUuid(m.id))) return Promise.reject(new Error('Mecanismo com identificador inválido'));
  if (new Set(form.mechanisms.map((m) => m.id)).size !== form.mechanisms.length) {
    return Promise.reject(new Error('Mecanismos com identificador repetido'));
  }
  return store.transaction('readwrite', async () => {
    if (!(await r.events.getById(target.eventId))) throw new Error('Evento não encontrado');
    if (!(await r.teams.getById(target.teamId))) throw new Error('Equipe não encontrada');
    if (!(await r.scouts.getById(target.scoutId))) throw new Error('Scout não encontrado');

    const data = {
      ...form.legacy,
      robotName: form.robotName,
      answers: form.answers as unknown as JsonValue,
      mechanismList: form.mechanisms as unknown as JsonValue,
    };
    const existing = (await r.pitScoutReports.findBy('teamId', target.teamId)).find(
      (p) => p.eventId === target.eventId && p.deviceId === deviceId,
    );
    const content = { scoutId: target.scoutId, data, notes: form.notes, status: 'submitted' as const, formVersion: PIT_FORM_VERSION };
    return existing
      ? r.pitScoutReports.update(existing.id, content)
      : r.pitScoutReports.create({ ...target, ...content, deviceId });
  });
}

export async function findPitReport(
  store: AppStore,
  eventId: UUID,
  teamId: UUID,
  deviceId: UUID,
): Promise<PitScoutReport | undefined> {
  const reports = (await store.repositories.pitScoutReports.findBy('teamId', teamId))
    .filter((p) => p.eventId === eventId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  // Prefere o deste aparelho; senão mostra um importado como ponto de partida.
  return reports.find((p) => p.deviceId === deviceId) ?? reports[0];
}

/**
 * Uma ficha importada de outro aparelho serve de ponto de partida, mas não
 * recebe fotos: ao salvar, este aparelho cria a própria ficha.
 */
export async function photoReportId(store: AppStore, eventId: UUID, teamId: UUID, deviceId: UUID): Promise<UUID | undefined> {
  const found = await findPitReport(store, eventId, teamId, deviceId);
  return found?.deviceId === deviceId ? found.id : undefined;
}

export async function listPitReports(store: AppStore, eventId: UUID): Promise<PitScoutReport[]> {
  return (await store.repositories.pitScoutReports.findBy('eventId', eventId)).sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
}

export async function addPitPhoto(store: AppStore, photo: Omit<PitPhoto, 'createdAt'>): Promise<void> {
  if (!isUuid(photo.id)) throw new Error('id de foto inválido');
  if (!photo.blob.type.startsWith('image/')) throw new Error(`"${photo.name}" não é uma imagem`);
  if (photo.blob.size > MAX_PHOTO_BYTES) throw new Error(`"${photo.name}" passa de 8 MB`);
  const report = await store.repositories.pitScoutReports.getById(photo.reportId);
  if (!report) throw new Error('Salve o formulário antes de anexar fotos');
  if (photo.mechanismId !== undefined && !pitFormOf(report).mechanisms.some((m) => m.id === photo.mechanismId)) {
    throw new Error('Salve a ficha com este mecanismo antes de anexar fotos a ele');
  }
  await store.photos.put({ ...photo, createdAt: new Date().toISOString() });
}

export async function listPitPhotos(store: AppStore, reportId: UUID): Promise<PitPhoto[]> {
  return (await store.photos.listByReport(reportId)).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}
