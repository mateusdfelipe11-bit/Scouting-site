# SBSS — Steel Bulls Scouting System

## Primeira execução
Requer Node 20.19+ ou 22.12+. A internet é necessária apenas para instalar.

```bash
npm install
npm run verify   # tipos + testes (inclui IndexedDB) + build
npm run dev      # desenvolvimento (sem service worker)
npm run build && npm run preview   # PWA: use para testar o modo offline
```

Faça commit do `package-lock.json` gerado.

Documentação: [Live Match Scouting](docs/live-match-scouting.md) · [Roteiro de demonstração](docs/roteiro-demonstracao.md).

## Identidade visual e aparência
- Tela inicial (`#/`): hero com a foto da equipe, o escudo original (`public/brand/steel-bulls-escudo.jpg`, sem alterações) e o botão "Entrar no sistema" (`#/painel`). A foto só aparece aqui.
- Painel (`#/painel`): central de comando do evento ativo (escolhido e salvo no aparelho), só com dados reais e estados vazios. Dados, importação/exportação e demonstração ficam em Configurações.
- Configurações (`#/configuracoes`) → Tema (Escuro, Claro, Seguir o dispositivo) e Animações (Cinematográfico, Equilibrado, Discreto, Reduzido).
- Tokens em `src/app/styles/index.css`; o tema e o nível de animação são aplicados por `data-theme` e `data-motion` no `<html>`. `prefers-reduced-motion` força o nível reduzido e a tela de registro de partida não anima.
- As preferências ficam na tabela `meta` do Dexie (`preferences:device`), por dispositivo, fora dos backups. Não há conta nem sincronização; a chave foi pensada para um futuro `user:<id>`.

## Live Match Scouting
- Fases da temporada em abas (Autônomo, Teleoperado, Final), estratégia observada com histórico, ocorrências rápidas (falha com "voltou a funcionar?"), posição inicial no campo simplificado e comentário opcional. Fluxo de finalização com resumo e avisos que não bloqueiam.
- Estratégia, ocorrências, autônomo e posição ficam em `report.data.live` (sem mudar o esquema do banco). Relatórios antigos continuam legíveis.
- O campo só aparece se a configuração da temporada trouxer `startPositions` (porcentagens x/y); o app não inventa o layout de nenhuma temporada.
- Pontuação individual do scout nunca é apresentada como placar da aliança.

## Camadas
`app` (composição, rotas, PWA) → `features` → `core` (domínio, repositórios, Dexie, serviços) → `shared`.
`shared/lib/services.ts` referencia o contrato de `core` apenas com `import type`.
A interface acessa dados apenas por `useServices()`.

## Validação manual
1. `npm run build && npm run preview`, abra o endereço exibido.
2. Anote o ID do dispositivo, recarregue: deve ser o mesmo.
3. Espere "Pronto para uso offline", desligue a rede (ou DevTools → Network → Offline) e recarregue.
4. Exporte; importe o mesmo arquivo: deve informar 0 novos.
5. Em DevTools → Application, confira o banco `sbss`, o manifest e o service worker.

## Limitações conhecidas
- O Technical Intelligence foi removido; as informações técnicas vivem no Pit Scouting (entrevista guiada, mecanismos ilimitados, fotos por mecanismo; fichas antigas continuam legíveis).
- Fotos do pit ficam só no aparelho (não entram na exportação JSON).
- O escudo original é um JPEG opaco; por isso aparece num halo claro de bordas esfumadas, sem alterar o arquivo. Os ícones do PWA não foram alterados.
- Preferências de aparência valem só para o dispositivo. Usuários de tema claro podem ver um breve fundo escuro antes de a preferência carregar.
- Gráficos são SVG/CSS próprios (colunas e faixas) em Team Intelligence e no Painel; só exibem dados existentes.
- Exclusões são físicas e não se propagam por importação (revisar antes da sincronização).
- Não há unicidade de número de equipe/partida: dois dispositivos podem cadastrar a mesma equipe com ids diferentes.
- A integridade referencial é verificada na importação, não em `create`/`update`/`delete`.
- Conflitos usam o relógio de cada dispositivo.
- Para celulares na rede local, o PWA exige HTTPS (`localhost` é exceção).
