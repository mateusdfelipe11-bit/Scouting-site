# Live Match Scouting

## Configuração da temporada
Os botões vêm deste arquivo (importe em Match Scouting → Coordenação).
`season` deve ser igual à temporada do evento. Substitua o exemplo pelas ações reais.

```json
{
  "format": "sbss-season-config",
  "season": "NOME-DA-TEMPORADA",
  "version": 1,
  "actions": [
    { "key": "identificador-unico", "label": "Texto do botão", "points": 1, "group": "Opcional", "phase": "auto" }
  ]
}
```

`phase` é opcional (`auto`, `teleop` ou `endgame`). Sem ela, o Team Intelligence mostra só o
total. Para acrescentar fases a uma configuração já importada, importe uma **versão** nova.
Sessões antigas continuam com a configuração em que foram registradas.
Para mudar ações, aumente `version`. Relatórios já iniciados mantêm a versão antiga.
Importe a configuração em um só aparelho e distribua pela exportação de dados.

## Teste rápido (dados marcados como TESTE)
Use um perfil de navegador sem dados reais.
1. `node scripts/make-test-data.mjs`, depois `npm run build && npm run preview`.
2. Dashboard → Importar `sbss-dados-TESTE.json`.
3. Match Scouting → Coordenação: evento, Qualificatória 1, escolha os scouts, salve.
4. Aba Scout: escolha um nome e abra a atribuição.
5. Toque nos botões, desfaça, escreva uma observação e recarregue a página.
6. Aba Histórico: confira horários, o item riscado e a observação.

## Seis aparelhos, sem sincronização
1. Coordenador: salva as atribuições e exporta no dashboard.
2. Cada scout: importa o arquivo, escolhe o próprio nome e registra.
3. Cada scout: exporta; o coordenador importa os seis arquivos.

## Limites atuais
- Nada é transmitido em tempo real; Supabase está pendente (`src/core/sync/SyncGateway.ts`).
- Não há login: qualquer pessoa pode abrir a aba Coordenação ou escolher outro nome.
- Eventos, equipes, partidas e scouts ainda não têm tela de cadastro.
- Sessão encerrada não aceita ações, desfazer nem observações.
- Cada partida precisa de 3 robôs por aliança (`ROBOTS_PER_ALLIANCE`).
- Todos os aparelhos precisam da mesma versão do app: backups agora usam o formato 3
  (os formatos 1 e 2 continuam aceitos na importação).

## Sessões
Cada sessão é um `MatchScoutReport` (partida, equipe, scout, dispositivo, atribuição,
`sessionNumber`, `createdAt`, `updatedAt`, `endedAt`). Reiniciar encerra a atual e cria
a seguinte; nada é apagado. Registros novos usam UUID v4; os antigos (v7) continuam válidos.
