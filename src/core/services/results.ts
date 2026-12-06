import type { MatchResult, UUID } from '../domain/types.ts';
import type { DataStore } from '../repositories/Repository.ts';

export type ResultInput = Omit<MatchResult, 'id' | 'createdAt' | 'updatedAt' | 'eventId' | 'matchId'>;

/** Resultado vigente: o atualizado mais recentemente (importações podem trazer outro). */
export function currentResult(results: MatchResult[], matchId: UUID): MatchResult | undefined {
  return results.filter((r) => r.matchId === matchId).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
}

/** Um resultado por partida; salvar de novo corrige o existente. */
export function saveResult(store: DataStore, matchId: UUID, input: ResultInput): Promise<MatchResult> {
  const r = store.repositories;
  return store.transaction('readwrite', async () => {
    const match = await r.matches.getById(matchId);
    if (!match) throw new Error('Partida não encontrada');
    const existing = currentResult(await r.matchResults.findBy('matchId', matchId), matchId);
    // Campos opcionais em branco apagam o valor anterior.
    const full = { redAuto: undefined, blueAuto: undefined, redTeleop: undefined, blueTeleop: undefined, ...input };
    return existing
      ? r.matchResults.update(existing.id, full)
      : r.matchResults.create({ ...full, eventId: match.eventId, matchId });
  });
}
