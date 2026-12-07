# Roteiro de teste e demonstração

A tela inicial é o hero; use "Entrar no sistema" para o Painel. Tema e animações ficam em Configurações.

Use um perfil de navegador sem dados reais. Antes de atualizar um aparelho que já tem
dados, **exporte o JSON** no Início.

Preparação: `npm run verify`, depois `npm run build && npm run preview`.
Se o app já estava instalado, toque em "Nova versão disponível — atualizar".

| Módulo | Passos | Esperado |
|---|---|---|
| Início | Carregar dados de DEMONSTRAÇÃO → Confirmar; repetir | 1 evento, 6 equipes, 3 partidas; sem duplicar |
| Coordenação | Match → Coordenação, Qualificatória 1, 6 scouts, Salvar, **F5** | Mesmo quadro, "6/6 com scout"; também ao voltar pelo menu |
| Reabrir | Fechar o navegador inteiro e abrir de novo | Atribuições continuam |
| Scout | Aba Scout, DEMO Scout 1, tocar ações, Desfazer, F5 | Mesma sessão e pontuação |
| Reiniciar | Reiniciar pontuação → Confirmar | Sessão 2 com 0 pt |
| Encerrar | Finalizar partida → Confirmar e finalizar, depois reabrir a sessão e F5 | Volta à seleção; sessão encerrada fica só leitura com resumo |
| Histórico | Aba Histórico, abrir as sessões | Pontuação final, horários, desfeitos riscados |
| Event Center | Calendário → abrir partida → digitar placar → F5 | Resultado salvo, marcado como digitado |
| Team Intelligence | Equipe DEMO → abas | Médias observadas (após encerrar sessão) separadas do placar da aliança |
| EPA (precisa de internet) | Adicionar equipe real → aba EPA → Consultar | Valores do Statbotics com data da consulta, ou aviso de indisponível |
| Confiabilidade | Nota, justificativa, ocorrência, F5 | Histórico mantido |
| Pit Scouting | Equipe → etapas guiadas (Informar / Nada-não / Sem informação, origem), mecanismo com nome, Salvar, foto do mecanismo, F5 | Respostas, origem, mecanismo e foto continuam; "Salvar e ir para a próxima equipe" na última etapa |
| Painel | Carregar demonstração em Configurações → abrir Painel | Evento ativo, indicadores reais, cobertura por fonte; sem bloco de instruções |
| Comparar equipes | Team Intelligence → escolher 2 equipes | Observado e EPA em tabelas e gráficos separados |
| Match Briefing | Partida, aliança azul, anotar, Salvar, F5 | Continua na aliança azul, com as anotações |
| Rascunhos | Coordenação: escolher sem salvar, ir ao Início, voltar, F5 | Escolhas voltam, marcadas como não salvas |
| Nova sessão | Em sessão encerrada, tocar "Nova sessão" | Pede confirmação |
| Atualização do app | Publicar nova versão com o app aberto | Aviso "Nova versão disponível"; só atualiza ao tocar |
| Department | Abrir | Scouts reais do aparelho e estrutura DEMONSTRAÇÃO |
| Offline | Esperar "Pronto para uso offline", desligar a rede, F5 | App abre com os dados |

## Real x demonstrativo
- **Grava dados:** distribuição, sessões, pit, fotos, equipes, código do evento, resultados,
  avaliações, ocorrências, planos, importação.
- **Externo real:** Statbotics, só ao tocar em "Consultar". Guardado no aparelho.
- **Ilustrativo:** evento DEMO e áreas/tarefas do Department.

## Atenção na apresentação
- Consulte o Statbotics das equipes reais **antes**, com internet.
- A integração nunca foi executada contra a API real no ambiente em que foi escrita: teste antes.
- Equipes de demonstração (99001–99006) não têm EPA.
- Um EPA por partida exige código do evento (TBA), qualificatória com mesmo número e equipes.

## Limites
- Sem sincronização, login ou permissões.
- Fotos e a cópia do Statbotics não entram na exportação JSON.
- Eventos, partidas e scouts só entram por importação ou demonstração.
- Não há entidade separada de robô: a ficha de pit (equipe + evento) o representa.
- Resultados do Statbotics aparecem na análise e no perfil, não na lista do Event Center.
- Avaliações e ocorrências não podem ser apagadas.
- Horários vêm do relógio do aparelho.
- Não há aprovação registrada de briefing: o coordenador revisa e aprova fora do sistema.
- Feche outras abas do SBSS antes de atualizar o app.
- Se um scout for trocado com a sessão aberta, ela fica "em andamento" e fora das médias.
- Textos não salvos de pit e briefing não sobrevivem a recarregar a página (o app pede confirmação).
- Eventos e membros não têm cadastro pela tela; Department não grava dados próprios.


## Live Match Scouting (evolução)

| Passo | O que conferir |
|---|---|
| Abrir a atribuição | Fases (Autônomo, Teleoperado, Final) em abas com subtotal; autônomo mostra "pontuou" derivado dos toques e a posição inicial (versão 3 da temporada DEMONSTRAÇÃO tem posições fictícias) |
| Estratégia | Não identificada no início; um toque muda; o histórico das mudanças fica guardado |
| Ocorrências | Um toque registra; "Falha do robô" pergunta "Voltou a funcionar?"; ✕ marca como engano sem apagar |
| F5 | Pontos, estratégia, posição, ocorrências e comentário continuam |
| Finalizar partida | Resumo, avisos sem bloquear, Corrigir, Confirmar e finalizar volta à seleção da próxima partida |
