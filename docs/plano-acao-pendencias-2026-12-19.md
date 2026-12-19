# Plano de ação faseado — pendências em aberto

Base: `main` em `8fcf557` (19/12/2026, depois do merge do #103). Fontes: CI da `main`, PRs abertos, `docs/relatorio-anti-vicio-design-2026-12-19.md`, `docs/roteiro-leitor-de-tela.md` e o que o `docs/plano-evolucao-aplicacao.md` ainda marca como pendente.

Escopo desta rodada: estabilizar a `main`, fechar o relatório anti-vício da tarde, medir desempenho depois do #99 e só então avançar o backlog de produto. Funções novas das fases 4 e 5 do plano de evolução ficam fora.

## Regras para todas as fases

- **Um PR por fase**, na ordem da tabela, salvo as frentes marcadas como paralelas.
- A fase seguinte parte de `main` depois que o PR anterior for mesclado.
- Cada PR de código roda `npm run test:unit` e `npm run test:e2e` (desktop e celular) e só é mesclado com o CI verde.
- Correção visual entra com screenshots antes/depois em 390 px e 1280 px, temas claro e escuro.
- Mudou CSS ou JS do shell? Suba `CACHE_NAME` em `sw.js` (hoje `monitor-cidadao-v69`).
- Mudou `_headers`? Rode os testes que usam `contentSecurityPolicy()`.
- Nenhuma fase inventa dado, altera fonte oficial ou enfraquece privacidade.
- Fechar PR antigo, mesclar Dependabot com CI vermelho ou pular fase exige decisão explícita.
- Reversão: cada fase é um PR isolado.

## Visão geral

| Fase | Tema | Tamanho | Depende de | Paralela com |
|---|---|---|---|---|
| 0 | CI da `main` e portão de publicação | Pequeno | — | — |
| 1 | Higiene dos PRs abertos | Pequeno | 0 (para mesclar) | 5 |
| 2 | Anti-vício B: texto e consistência | Pequeno | 0 | 5, 6 |
| 3 | Anti-vício C: Comparador e seleção | Médio | 2 | 5, 6 |
| 4 | Anti-vício D: tipografia e alvos | Médio | 3 | 5, 6 |
| 5 | Prova em aparelho e estresse pós-#99 | Médio + teste manual | 0 | 1–4 |
| 6 | Desempenho só depois da medição | Médio | 5 | 2–4 |
| 7 | Integridade ainda parcial | Médio | 0 | 8 |
| 8 | Paridade Expo | Médio | 7 (procedência) | 7 |
| 9 | Funções P1 ainda não começadas | Grande | 7 e 8 | — |

A fase 0 é bloqueante: a `main` publicou o #103 com o job de navegador vermelho, porque `deploy.yml` só exige `test:unit`.

---

## Fase 0 — CI da `main` e portão de publicação

Objetivo: a `main` volta a ficar verde e deixa de publicar quando o navegador falha.

| # | Correção | Onde | Mudança |
|---|---|---|---|
| 0.1 | Teste `bloco unfilled some sem deixar caixa vazia` | `tests/e2e/ads.spec.mjs` | O iframe sandboxed pede `/src/brand.js` com origem `null`. O mock faz `route.fetch()` e a página fecha no meio do pedido (`Target page, context or browser has been closed`). Cumprir a rota sem `fetch` tardio, ou encerrar com `page.unrouteAll({ behavior: 'ignoreErrors' })` depois de esperar o estado `unfilled`. |
| 0.2 | Teste instável `CSP do _headers não bloqueia nada do app` | `tests/e2e/app.spec.mjs` | Mesma classe de falha: `route.fulfill` com resposta já descartada. Encerrar as rotas no fim do teste. |
| 0.3 | Publicação sem o job de navegador | `.github/workflows/deploy.yml` | O deploy na `main` passa a esperar o CI de navegador (ou a repetir `test:e2e`) antes do `wrangler deploy`. Unitários sozinhos não bastam. |

**Aceite:** o CI da `main` fica verde no commit do merge; um push com e2e vermelho não publica; `scripts/verify-public.mjs` continua passando no `workers.dev`.

**Risco:** o iframe de anúncio já teve corrida de rota no Playwright. O teste precisa falhar de novo se a caixa vazia voltar, não só silenciar o `fetch`.

---

## Fase 1 — Higiene dos PRs abertos

Objetivo: a fila do GitHub refletir o que ainda falta, sem mesclar correção já presente na `main`.

| # | Item | Ação |
|---|---|---|
| 1.1 | [#35](https://github.com/klivfy/Cola-Cidada/pull/35), [#36](https://github.com/klivfy/Cola-Cidada/pull/36), [#38](https://github.com/klivfy/Cola-Cidada/pull/38) | Conferir de novo PNG (`roundRect` em `src/share.js`), CSV de emendas por cabeçalho e SW em `/index.html`. Se a `main` já cobre, fechar com comentário apontando o commit. |
| 1.2 | [#37](https://github.com/klivfy/Cola-Cidada/pull/37) | Conferir o que ainda falta para build e sincronização Expo no Windows. O que já está na `main` sai do PR; o resto vira um PR novo a partir da `main` atual, ou o PR fecha. |
| 1.3 | [#59](https://github.com/klivfy/Cola-Cidada/pull/59) | O diagnóstico de 18/12 ficou para trás: abort de API, `onStore` no Comparador/Resumo e listas estáticas já avançaram. Fechar ou atualizar o relatório contra a `main` atual. |
| 1.4 | Dependabot [#86](https://github.com/klivfy/Cola-Cidada/pull/86)–[#96](https://github.com/klivfy/Cola-Cidada/pull/96) | Mesclar só o que estiver com CI verde e sem salto maior de Expo/React Native. O [#96](https://github.com/klivfy/Cola-Cidada/pull/96) (expo-router 59) quebrou o job Expo: fica aberto até haver migração própria. |
| 1.5 | Rascunhos [#32](https://github.com/klivfy/Cola-Cidada/pull/32) e [#33](https://github.com/klivfy/Cola-Cidada/pull/33) | Skills paradas desde outubro. Manter em rascunho ou fechar; não entram no caminho crítico. |

**Aceite:** cada PR restante tem dono e próximo passo; nenhum PR obsoleto continua aberto sem comentário.

**Dependência:** fechar PR é decisão de quem mantém o repositório.

---

## Fase 2 — Anti-vício B: texto e consistência

Objetivo: a interface em pt-BR deixa o jargão e os títulos desalinhados do relatório da tarde.

| # | Achado | Onde | Mudança |
|---|---|---|---|
| 2.1 | “Fora do roster atual” | `src/views/politicos.js` | “Fora da lista atual da Câmara” (ou o órgão certo), com o motivo no texto de apoio. O campo interno `rosterMissing` pode permanecer. |
| 2.2 | “aparelho” e “dispositivo” | `src/main.js`, `src/views/perfil.js` | Usar “aparelho” em todos os pontos. |
| 2.3 | Título do Comparador | `src/views/comparador.js` | `<h1>` fica “Comparador”; o job vira subtítulo. |
| 2.4 | “&” e “(anexo)” | Perfil e Resumo | “e” no lugar de “&”; tirar “(anexo)” ou dizer o que o bloco é. |
| 2.5 | “PUBLICIDADE” | `src/ads.css` | Rótulo “Publicidade”, em caixa normal. |

**Aceite:** `tests/unit/integrity-copy` e e2e de copy passam; nenhum dos textos antigos permanece na interface.

**Risco:** testes que buscam o texto antigo. Atualizar no mesmo PR.

---

## Fase 3 — Anti-vício C: Comparador e seleção

Objetivo: uma barra de tarefa no Comparador e um só sinal de aba ativa.

| # | Achado | Onde | Mudança |
|---|---|---|---|
| 3.1 | Duas barras segmentadas | `src/views/comparador.js` (`#job-tabs` e `#house-tabs`) | “Câmara / Senado” vira chips junto da busca. A barra “Votações / Confrontar / Medidas” fica sozinha. Consultas salvas que gravam `house` continuam reaplicando a casa. |
| 3.2 | Indicador duplicado | abas `.segmented` / `.tab-ind` | Um sinal só (pílula tonal ou sublinhado). Chips de poder seguem tonais. |
| 3.3 | Transição de `width` | `.tab-ind`, `.step-dot` | `transform: scaleX()` com `transform-origin: left`. |

**Aceite:** e2e do Comparador e de consultas salvas passam; `chooseSection` e os testes de abas WAI-ARIA são atualizados no mesmo PR; screenshots do Comparador no celular.

**Risco:** `#house-tabs` é usado por consultas salvas e por testes. Trocar o seletor e a fixture juntos.

---

## Fase 4 — Anti-vício D: tipografia e alvos

Objetivo: rampa tipográfica estável e alvos da meta de 44 px onde o relatório apontou.

| # | Achado | Onde | Mudança |
|---|---|---|---|
| 4.1 | 20 tamanhos, 6 pesos, 15 raios | `src/styles.css`, `src/utilities.css`, `src/ads.css`, `DESIGN.md` | Rampa de 6–7 passos (12, 13, 14, 16, 20, 24, 28) e 3 pesos (400, 600, 700). Utilitários fora da rampa mapeiam para o passo vizinho. Raios em 3 tokens. |
| 4.2 | Links soltos de 19 px | Alertas, Cookies | `padding-block` para chegar a 24 px quando o link fica sozinho na linha. |
| 4.3 | Datas de 32 px em Alertas | `src/views/alertas.js`, `.input` | `min-height: 2.75rem` (44 px). |

**Aceite:** axe 0; teste de 13 px continua verde; screenshots das 7 telas principais; `DESIGN.md` atualizado.

**Risco:** a fase toca o CSS inteiro. Sem mudança de copy factual.

---

## Fase 5 — Prova em aparelho e estresse depois do #99

Objetivo: medir o que o CI não cobre. Pode andar em paralelo com as fases 1–4.

| # | Item | Como |
|---|---|---|
| 5.1 | Leitor de tela | Executar `docs/roteiro-leitor-de-tela.md` em iPhone (VoiceOver) e Android (TalkBack). Preencher a tabela de registro. Cada falha vira item de correção. |
| 5.2 | Estresse pós-#99 | Repetir o uso intenso (troca rápida de rota, Painel, Comparador, seguir várias pessoas) em produção ou preview, com rede real. Registrar se a lentidão generalizada do teste anterior permanece. |
| 5.3 | Lighthouse de produção | Usar o fluxo semanal já existente contra `monitor-cidadao.com.br` e anexar LCP, CLS, TBT, bytes e número de pedidos. |

**Aceite:** roteiro preenchido; nota curta do estresse; linha de base de Lighthouse anexada. Sem essa medição, a fase 6 não começa.

**Dependência externa:** 5.1 precisa de aparelho real. O ambiente do agente não substitui VoiceOver/TalkBack.

---

## Fase 6 — Desempenho só depois da medição

Objetivo: atacar só o que a fase 5 mostrar. Ordem sugerida se a medição confirmar o gargalo:

| # | Item | Quando entra |
|---|---|---|
| 6.1 | Empacotar o caminho crítico do Painel no celular, mantendo as outras views em `import()` | Se o primeiro acesso frio ainda tiver cascata longa de módulos depois do `modulepreload` atual. |
| 6.2 | CSS crítico / fatiar `styles.css` | Se o CSS bloquear o primeiro render. |
| 6.3 | Cache em IndexedDB para votações do Congresso | Se a troca de rota ainda esperar a API depois das listas estáticas. |
| 6.4 | Proxy ou cache na borda para APIs públicas | Só se a origem continuar lenta ou instável depois de 6.1–6.3. Worker com lógica só com necessidade comprovada. |

**Aceite:** cada item entra com medição antes/depois no mesmo perfil móvel. Sem ganho medido, o item não é mesclado.

---

## Fase 7 — Integridade ainda parcial

Objetivo: fechar o que o plano de evolução marca como pendente e afeta confiança no número.

| # | Item | Pendência registrada |
|---|---|---|
| 7.1 | M11 | Procedência (fonte, período, amostra parcial) nos indicadores do Comparador e nos totais do Expo. |
| 7.2 | M13 | Reconciliação da transição de mandatos de 2027, sem transferir acompanhamento em silêncio. |
| 7.3 | M19 | Seções de órgãos e emendas no JSON canônico do dossiê; verificação do código no app. |
| 7.4 | M20 | Somas comparáveis entre períodos do Siconfi; aditivo ligado ao contrato original. |
| 7.5 | M27 | Orçamento de cache por tipo de arquivo e expiração por versão de dados. |
| 7.6 | M25 | Monitor agendado de formato e disponibilidade das APIs oficiais, fora do CI de PR. |
| 7.7 | N01 | Incluir no “desde sua última visita” as votações do feed que ainda não viraram alerta. |

**Aceite:** cada item tem teste que falha sem a correção; valor ausente continua distinto de zero; falha de fonte continua distinta de lista vazia.

---

## Fase 8 — Paridade Expo

Objetivo: o app nativo alcança a web no que o plano já prometeu.

| # | Item | Pendência registrada |
|---|---|---|
| 8.1 | Consultas salvas no Expo | A web já salva no Painel, Comparador e Alertas. |
| 8.2 | Guardar votações da Câmara e contratos | A Central do Expo já guarda alertas; faltam esses tipos. |
| 8.3 | Backup | Importar de arquivo, restauração por categoria e prévia de diferenças. O arquivo cifrado com senha já existe na web e no Expo. |
| 8.4 | M11 no Expo | Totais com a mesma procedência da web. |

**Aceite:** backup web ↔ Expo ida e volta; testes Expo verdes; o que o app nativo ainda não cobre fica escrito na tela, sem fingir paridade.

---

## Fase 9 — Funções P1 ainda não começadas

Só depois das fases 7 e 8. Ordem do plano de evolução:

1. **N09** — regras pessoais de alerta (limiar, categoria, pessoas), com prévia e sem chamar valor alto de irregularidade.
2. **N15** — links diretos públicos para perfil e registro, sem expor a lista privada.
3. **N03** — busca global com tipo, fonte e escopo.
4. **N11** — acompanhar proposição pelo ID oficial, mesmo sem acompanhar o autor.

**Aceite:** primeira entrega verificável de cada ID, como está na tabela do plano de evolução. N12 em diante espera N11.

---

## Fora deste plano

- Fases 4 e 5 do plano de evolução (comparações múltiplas, séries históricas, explorador de contratos, LAI, cobertura municipal nova).
- Distribuição do Expo nas lojas e identificadores oficiais de publicação nativa.
- Mesclar Dependabot de salto maior (Expo 59, React Native 0.89) sem PR de migração.
- Instalar as skills dos rascunhos #32 e #33.

## Primeira execução

Começar pela fase 0. Sem CI verde na `main`, as fases seguintes empilham em cima de um portão furado.
