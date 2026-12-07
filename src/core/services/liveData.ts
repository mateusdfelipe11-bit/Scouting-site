/**
 * Dados da sessão além dos toques de pontuação: estratégia observada, ocorrências
 * rápidas, autônomo e posição inicial. Ficam em `report.data.live`, sem mudar o
 * esquema do banco; relatórios antigos (sem `live`) leem como "nada informado".
 * O histórico é preservado: nada é apagado, só marcado.
 */
import type { JsonValue, MatchScoutReport, UUID } from '../domain/types.ts';
import type { DataStore } from '../repositories/Repository.ts';
import { isUuid } from '../../shared/lib/ids.ts';
import { getSeasonConfig } from './seasonConfig.ts';

export const STRATEGIES = ['unidentified', 'scoring', 'defense', 'mixed'] as const;
export type Strategy = (typeof STRATEGIES)[number];
export const STRATEGY_LABEL: Record<Strategy, string> = {
  unidentified: 'Não identificado',
  scoring: 'Pontuação',
  defense: 'Defesa',
  mixed: 'Misto',
};

export const OCCURRENCE_KINDS = ['fast', 'slow', 'failure', 'connection', 'other'] as const;
export type OccurrenceKind = (typeof OCCURRENCE_KINDS)[number];
export const OCCURRENCE_LABEL: Record<OccurrenceKind, string> = {
  fast: 'Robô rápido',
  slow: 'Robô lento',
  failure: 'Falha do robô',
  connection: 'Problema de conexão',
  other: 'Outro',
};

export interface Occurrence {
  id: UUID;
  kind: OccurrenceKind;
  at: string;
  /** Só para falhas: `undefined` = não informado. */
  recovered?: boolean;
  /** Marcada como engano; continua gravada. */
  removedAt?: string;
}

export interface StrategyChange {
  id: UUID;
  value: Strategy;
  at: string;
}

export interface LiveData {
  strategy: Strategy;
  strategyHistory: StrategyChange[];
  occurrences: Occurrence[];
  /** O scout marcou que o robô NÃO pontuou no autônomo (diferente de não informado). */
  autoNoScore: boolean;
  /** Chave de `SeasonConfig.startPositions`. */
  startPosition?: string;
}

export const emptyLiveData = (): LiveData => ({ strategy: 'unidentified', strategyHistory: [], occurrences: [], autoNoScore: false });

export type LiveChange =
  | { type: 'strategy'; id: UUID; value: Strategy; at: string }
  | { type: 'occurrence'; id: UUID; kind: OccurrenceKind; at: string }
  | { type: 'occurrence-update'; id: UUID; recovered?: boolean; removedAt?: string }
  | { type: 'auto'; noScore: boolean }
  | { type: 'start'; key: string | undefined };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown) => (typeof v === 'string' ? v : '');

/** Leitura tolerante: dados ausentes ou mal formados viram "nada informado". */
export function parseLiveData(data: MatchScoutReport['data'] | undefined): LiveData {
  const live = data?.['live'];
  const result = emptyLiveData();
  if (!isRecord(live)) return result;
  const strategy = STRATEGIES.find((s) => s === live['strategy']);
  if (strategy) result.strategy = strategy;
  if (Array.isArray(live['strategyHistory'])) {
    for (const entry of live['strategyHistory']) {
      const value = isRecord(entry) ? STRATEGIES.find((s) => s === entry['value']) : undefined;
      if (isRecord(entry) && value && isUuid(text(entry['id']))) {
        result.strategyHistory.push({ id: text(entry['id']), value, at: text(entry['at']) });
      }
    }
  }
  if (Array.isArray(live['occurrences'])) {
    for (const entry of live['occurrences']) {
      const kind = isRecord(entry) ? OCCURRENCE_KINDS.find((k) => k === entry['kind']) : undefined;
      if (!isRecord(entry) || !kind || !isUuid(text(entry['id']))) continue;
      result.occurrences.push({
        id: text(entry['id']),
        kind,
        at: text(entry['at']),
        ...(typeof entry['recovered'] === 'boolean' && { recovered: entry['recovered'] }),
        ...(typeof entry['removedAt'] === 'string' && { removedAt: entry['removedAt'] }),
      });
    }
  }
  result.autoNoScore = live['autoNoScore'] === true;
  if (typeof live['startPosition'] === 'string' && live['startPosition']) result.startPosition = live['startPosition'];
  return result;
}

/** Aplica uma mudança. Repetir a mesma mudança (mesmo id) não duplica. */
export function applyLiveChange(live: LiveData, change: LiveChange): LiveData {
  switch (change.type) {
    case 'strategy': {
      if (live.strategyHistory.some((s) => s.id === change.id)) return live;
      return {
        ...live,
        strategy: change.value,
        strategyHistory: [...live.strategyHistory, { id: change.id, value: change.value, at: change.at }],
      };
    }
    case 'occurrence': {
      if (live.occurrences.some((o) => o.id === change.id)) return live;
      return { ...live, occurrences: [...live.occurrences, { id: change.id, kind: change.kind, at: change.at }] };
    }
    case 'occurrence-update':
      return {
        ...live,
        occurrences: live.occurrences.map((o) =>
          o.id === change.id
            ? {
                ...o,
                ...(change.recovered !== undefined && { recovered: change.recovered }),
                ...(change.removedAt !== undefined && o.removedAt === undefined && { removedAt: change.removedAt }),
              }
            : o,
        ),
      };
    case 'auto':
      return { ...live, autoNoScore: change.noScore };
    case 'start': {
      const { startPosition: _previous, ...rest } = live;
      return change.key === undefined ? rest : { ...rest, startPosition: change.key };
    }
  }
}

function validate(change: LiveChange): string | undefined {
  if (change.type === 'strategy') {
    if (!isUuid(change.id)) return 'id inválido';
    if (!STRATEGIES.includes(change.value)) return 'Estratégia inválida';
  }
  if (change.type === 'occurrence') {
    if (!isUuid(change.id)) return 'id inválido';
    if (!OCCURRENCE_KINDS.includes(change.kind)) return 'Tipo de ocorrência inválido';
  }
  if (change.type === 'occurrence-update' && !isUuid(change.id)) return 'id inválido';
  return undefined;
}

/** Grava uma mudança na sessão aberta. Mudanças são aplicadas em ordem pelo controlador da tela. */
export function updateLiveData(store: DataStore, reportId: UUID, change: LiveChange): Promise<LiveData> {
  const reports = store.repositories.matchScoutReports;
  const invalid = validate(change);
  if (invalid) return Promise.reject(new Error(invalid));
  return store.transaction('readwrite', async () => {
    const report = await reports.getById(reportId);
    if (!report) throw new Error('Sessão não encontrada');
    if (report.endedAt) throw new Error('Sessão encerrada: não pode ser alterada');
    const current = parseLiveData(report.data);
    if (change.type === 'occurrence-update' && !current.occurrences.some((o) => o.id === change.id)) {
      throw new Error('Ocorrência não encontrada');
    }
    if (change.type === 'start' && change.key !== undefined) {
      const config = await getSeasonConfig(store, report.formVersion);
      if (!config?.startPositions?.some((p) => p.key === change.key)) throw new Error('Posição inicial desconhecida nesta temporada');
    }
    const next = applyLiveChange(current, change);
    if (next === current) return current;
    await reports.update(reportId, { data: { ...report.data, live: next as unknown as JsonValue } });
    return next;
  });
}
