# Fase 1 — higiene dos PRs abertos

**Data:** 19/12/2026 (America/Sao_Paulo)  
**Base:** `main` em `500c51a` (depois do merge do #108).  
**Escopo:** conferir a fila do GitHub contra o código atual. Este documento não fecha PR e não mescla Dependabot. Fechar PR antigo continua decisão de quem mantém o repositório. A fase 0 ([#106](https://github.com/klivfy/Cola-Cidada/pull/106)) ainda não está na `main`; mesclar outro PR espera esse portão.

O plano em [#105](https://github.com/klivfy/Cola-Cidada/pull/105) foi escrito sobre `8fcf557`. Desde então as fases B, C e D do relatório anti-vício entraram na `main` pelos PRs #104, #107 e #108.

## 1. Correções que já estão na `main`

Os PRs #35, #36, #37 e #38 seguem abertos porque o GitHub não os fechou. O conteúdo entrou na `main` em 14/12/2026 pelo [#39](https://github.com/klivfy/Cola-Cidada/pull/39) (`e5e3f29`, “Gate A: release PWA para produção (#35–#38 + dados)”). As pontas das branches originais não são ancestrais da `main`; a conferência abaixo é pelo código atual, não pelo histórico da branch.

| PR | O que o PR pedia | O que a `main` tem hoje | Próximo passo |
|---|---|---|---|
| [#35](https://github.com/klivfy/Cola-Cidada/pull/35) | Card PNG com `roundRect` e teste de download | `src/share.js` desenha com `beginPath` + `roundRect` + `stroke`/`fill`. `tests/e2e/share.spec.mjs` cobre foto, ausência de foto e foto que falha. O arquivo esperado hoje é `monitor-cidadao-deputado-teste.png`. O job de navegador roda em `ubuntu-24.04`. | Fechar. Mesclar a branch antiga reescreveria `share.js` para um estado anterior. |
| [#36](https://github.com/klivfy/Cola-Cidada/pull/36) | CSV de emendas lido pelo cabeçalho | `scripts/build-emendas.mjs` e `tests/unit/emendas.test.mjs` são iguais aos da branch do PR. Coluna ausente falha; CSV sem município monitorado também falha. | Fechar. |
| [#38](https://github.com/klivfy/Cola-Cidada/pull/38) | `/index.html` offline usa a página raiz | `sw.js` trata navegação para `/index.html` como `/`. `tests/e2e/offline.spec.mjs` abre `/index.html` sem rede. O `CACHE_NAME` atual é `monitor-cidadao-v72`; a branch do PR ainda grava `cola-cidada-v37` e um shell antigo. | Fechar. Mesclar a branch antiga desfaria o cache atual. |
| [#37](https://github.com/klivfy/Cola-Cidada/pull/37) | Build e sincronização Expo no Windows | A `main` já tem `pathToFileURL`, staging com restauração em `expo-app/scripts/sync-data.mjs`, `tests/unit/sync-data.test.mjs`, `fileURLToPath` nos testes, quebra de linha `\r?\n`, `join` nos metadados excluídos de `build-public.mjs`, datas civis em UTC em `fmtDate` e o teste de mandato no fuso `America/Sao_Paulo`. O teste unitário da data da ALESP espera `31/01/2031`, porque o ciclo de mandato avançou depois do PR. | Fechar. Não resta correção de Windows fora da `main`. Um PR novo não é necessário. |

## 2. Relatório de estresse (#59)

[#59](https://github.com/klivfy/Cola-Cidada/pull/59) só adiciona `docs/relatorio-avaliacao-perf-stress-2026-12-18.md`, escrito sobre `5243116`. O diagnóstico descreve a `main` daquele dia. Na `main` atual:

| Causa P0 do relatório | Estado em `500c51a` |
|---|---|
| API do Congresso sem abort ao trocar de rota | `beginLiveWork()` em `src/main.js` e `AbortController` em `src/api.js` cancelam a consulta anterior. |
| `store.set` remonta Comparador, Resumo e Meus políticos | Comparador, Início e Poderes exportam `onStore` e não remontam. Painel, Alertas e Perfil atualizam no lugar. `src/views/politicos.js` (rota Meus políticos) continua sem `onStore`: um `store.set` nessa tela ainda chama `render()`. |
| Shell gordo e listas do Congresso na rede no primeiro uso | Painel importa a ficha sob demanda. `allDeputies` e `allSenators` leem JSON estático primeiro. `refreshFollowed` e o prefetch esperam o ócio. O shell é cache-first, versionado por `CACHE_NAME`. |
| Service worker guarda Congresso sem prazo | Pedidos a `camara.leg.br` e `senado.leg.br` vão só à rede. O app mantém cache em memória com prazo de 5 minutos. |

O relatório ainda não está na `main`. Mesclá-lo sem atualizar publicaria causas que já foram corrigidas. Próximo passo: fechar o PR, ou atualizar o relatório contra a `main` atual e só então mesclar. A medição de estresse depois do #99 continua na fase 5; este inventário não a substitui.

## 3. Dependabot

Conferido em 19/12/2026. Nenhum destes PRs deve ser mesclado antes do #106. Salto maior de Expo ou React Native fica de fora mesmo com CI verde.

| PR | Mudança | CI | Leitura |
|---|---|---|---|
| [#86](https://github.com/klivfy/Cola-Cidada/pull/86) | `actions/upload-artifact` 4.6.2 → 7.0.2 | Verde | Candidato depois da fase 0. É salto de versão maior da action; revisar o workflow antes de mesclar. |
| [#87](https://github.com/klivfy/Cola-Cidada/pull/87) | `github/codeql-action/init` 3 → 4 | Vermelho | `init` e `analyze` precisam da mesma versão. O #87 e o #89 têm de entrar juntos, num PR só. O Lighthouse celular deste PR também falhou ao esperar a porta de depuração do Chrome. |
| [#88](https://github.com/klivfy/Cola-Cidada/pull/88) | `@axe-core/playwright` 4.10.2 → 4.14.1 | Vermelho | O navegador falhou em WCAG AA claro e escuro: `label-content-name-mismatch` em `.side-brand`, nas telas principais. Não mesclar sem corrigir o nome acessível ou o critério do teste. |
| [#89](https://github.com/klivfy/Cola-Cidada/pull/89) | `github/codeql-action/analyze` 3 → 4 | Vermelho | Mesma incompatibilidade de versão do #87. |
| [#90](https://github.com/klivfy/Cola-Cidada/pull/90) | `esbuild` 0.25.12 → 0.28.2 | Verde | Candidato depois da fase 0, com o CI de novo sobre a `main` atual. |
| [#91](https://github.com/klivfy/Cola-Cidada/pull/91) | `expo-constants` 57 → 58 | Vermelho | `expo-router@57.0.27` exige `expo-constants@^57`. É salto de SDK. |
| [#92](https://github.com/klivfy/Cola-Cidada/pull/92) | `@playwright/test` 1.56.1 → 1.66.0 | Verde | Candidato depois da fase 0. O comentário do CI ainda cita Playwright 1.56.1; conferir o job de navegador depois do bump. |
| [#93](https://github.com/klivfy/Cola-Cidada/pull/93) | `react` e `@types/react` no Expo | Vermelho | React 19.3.1 no teste contra o `react-native` que espera 19.2.3 (erro React #527). |
| [#94](https://github.com/klivfy/Cola-Cidada/pull/94) | `react-native` 0.86.3 → 0.89.1 | Vermelho | `react-native@0.89.1` não resolve com `react@19.2.3` e Expo 57. Salto maior: fica fora até migração própria. |
| [#95](https://github.com/klivfy/Cola-Cidada/pull/95) | `expo-status-bar` 57 → 58 | Verde | CI verde, mas o pacote é da linha 58 enquanto o app está em Expo 57. Não mesclar isolado. |
| [#96](https://github.com/klivfy/Cola-Cidada/pull/96) | `expo-router` 57 → 59 | Vermelho | `expo-router@59.0.2` pede `@expo/ui@^59` e o app tem `@expo/ui@57`. Permanece aberto até migração própria. |

## 4. Rascunhos

| PR | Conteúdo | Estado na `main` | Próximo passo |
|---|---|---|---|
| [#32](https://github.com/klivfy/Cola-Cidada/pull/32) | Skill `/brag` em `.claude/skills` | A pasta não existe na `main`. Rascunho desde 21/10/2026. | Manter em rascunho ou fechar. Fora do caminho crítico. |
| [#33](https://github.com/klivfy/Cola-Cidada/pull/33) | Skill `improve-codebase-architecture` | A pasta não existe na `main`. Rascunho desde 25/10/2026. | Manter em rascunho ou fechar. Fora do caminho crítico. |

## 5. PRs desta rodada

| PR | Papel | Próximo passo |
|---|---|---|
| [#105](https://github.com/klivfy/Cola-Cidada/pull/105) | Plano de ação | Atualizar o texto: B, C e D já estão na `main`. |
| [#106](https://github.com/klivfy/Cola-Cidada/pull/106) | Fase 0 | Mesclar só com CI verde sobre a `main` atual. O merge ainda publica pelo fluxo antigo; o portão novo vale no CI seguinte. |

## Decisões pedidas

1. Fechar #35, #36, #37 e #38, com comentário apontando `e5e3f29`.
2. Fechar #59, ou pedir a atualização do relatório antes de qualquer merge.
3. Depois da fase 0, quais Dependabot verdes entram: #86, #90 e #92. #95 fica de fora enquanto o Expo for 57.
4. Manter #32 e #33 em rascunho, ou fechá-los.
5. #87 e #89 só juntos. #88, #91, #93, #94 e #96 ficam abertos.
