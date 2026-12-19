# Plano de execução faseada — correções visuais, de desempenho e de acessibilidade

Base: `docs/relatorio-visual-desempenho-acessibilidade-2026-12-19.md`. Escopo: PWA web (`src/`). O app Expo fica fora deste plano.

## Regras para todas as fases

- **Um PR por fase**, na ordem abaixo. A fase seguinte começa a partir de `main` depois que o PR anterior for mesclado.
- Cada PR roda `npm run test:unit` e `npm run test:e2e` (desktop e celular) e só é mesclado com o CI verde.
- Cada correção visual entra com screenshots antes/depois em 390 px e 1280 px, nos temas claro e escuro, anexados ao PR.
- Mudou CSS ou JS do shell (`APP_SHELL` em `sw.js`)? Suba `CACHE_NAME` (hoje `monitor-cidadao-v55`, após a fase 1).
- Mudou `_headers`? Rode os testes que usam `contentSecurityPolicy()` (`tests/e2e/fixtures.mjs`).
- Nenhuma fase muda copy factual, dados ou fluxo de privacidade.
- Reversão: cada fase é um PR isolado; reverter o commit de merge desfaz a fase sem afetar as outras.

## Visão geral

| Fase | Tema | Tamanho | Depende de | Pode ir à produção sozinha |
|---|---|---|---|---|
| 0 | Mesclar o relatório e o `CLAUDE.md` (PR #66) | Pronto | — | Sim (só docs) |
| 1 | Acessibilidade imediata | Pequeno (≈1 dia) | 0 | Sim |
| 2 | Prova de acessibilidade (zoom, texto ampliado, leitor de tela) | Médio (1–2 dias + teste manual) | 1 | Sim |
| 3 | Estrutura móvel do Painel e do Comparador | Médio (2–3 dias) | 1 | Sim, com aprovação visual |
| 4 | Desempenho com medição real | Médio (2 dias) | 0 | Sim |
| 5 | Higiene do design system | Pequeno (≈1 dia) | 3 | Sim |

As fases 3 e 4 são independentes e podem andar em paralelo, em branches separadas, se houver duas frentes.

---

## Fase 1 — Acessibilidade imediata

Objetivo: fechar os achados que já têm causa conhecida no código.

| # | Correção | Onde | Mudança |
|---|---|---|---|
| 1.1 | Chips de poder com 40 px | `src/styles.css:2682` (`#painel-power button { min-height: 40px; }`) | Remover a regra (a base `button.chip` já garante 44 px em `styles.css:1040`) ou trocar por 44 px. Com isso os chips sobem para 44 px; conferir que continuam em uma linha no desktop. |
| 1.2 | Marcador do `<summary>` cortado no celular | `src/styles.css:2706` (`.comparador-themes-wrap > summary`), `src/views/comparador.js:220` | `list-style: none` + `::-webkit-details-marker { display: none }`; ícone `expand_more` à direita que gira 180° em `[open]` (respeitando reduced motion); `min-height: 44px` e `display: flex`. |
| 1.3 | Conclusão do carregamento não anunciada | `src/ui.js:455` (`skeleton()`), `src/views/comparador.js`, `src/views/inicio.js`, `src/views/alertas.js` | Criar em `ui.js` um helper `announce(root, texto)` que escreve em uma região `role="status"` fixa por view (fora das listas). Chamar ao terminar cada carga: "N votações da Câmara carregadas", "Não foi possível carregar…". O esqueleto mantém seu `role="status"`. |
| 1.4 | Campo de busca com cara de desativado | `src/styles.css:1151` (`.input` com `surface-container-highest`) | Fundo `var(--md-sys-color-surface-container-lowest)`; manter borda `outline` (4,65:1 sobre branco). No escuro, conferir contraste do contorno sobre `surface-container-lowest` escuro (≥ 3:1). |
| 1.5 | Botão de deixar de acompanhar mais forte que "Ver ficha" | `src/views/politicos.js:121` (`btn danger sm icon`), `src/styles.css:869` | Variante `.btn.danger.outline`: fundo transparente, ícone e borda em `--md-sys-color-error`. O snackbar de desfazer continua. Cheio só em exclusões irreversíveis (Apagar tudo no Perfil). |
| 1.6 | Espaçamento entre letras positivo no texto | `src/styles.css` (8 regras com `letter-spacing: 0.5px`, ex.: linhas 437, 464, 471, 562, 999, 1031, 1406, 1459) | Zerar em texto corrido e datas; manter no máximo `0.01em` em rótulos de 12 px. |
| 1.7 | `transition: all` | `src/utilities.css:253` (`.step-dot`) | `transition: background-color .25s ease, width .25s ease`. |

**Testes novos** (em `tests/e2e/a11y.spec.mjs`):
- no projeto `celular`, todo `button`, `[role=tab]`, `summary` e `a` fora de parágrafo tem altura e largura ≥ 44 px nas 7 rotas;
- o `summary` do Comparador fica inteiro dentro do viewport (`boundingBox().x ≥ 0`);
- com a API da Câmara simulada, a região de status termina com o texto de conclusão.

**Aceite:** axe continua com 0 violações; os três testes novos passam; screenshots antes/depois anexados.

---

## Fase 2 — Prova de acessibilidade

Objetivo: transformar a nota 3 em 4 provando o que o axe não cobre.

| # | Item | Como |
|---|---|---|
| 2.1 | Reflow em 320 px (WCAG 1.4.10) | Teste e2e com viewport 320×640 nas 7 rotas: sem rolagem horizontal, nenhum controle cortado. |
| 2.2 | Texto ampliado 200% (WCAG 1.4.4) | Teste e2e que aplica `html { font-size: 200% }` e confere: sem sobreposição de texto (bounding boxes de irmãos), sem conteúdo cortado por `overflow: hidden`. |
| 2.3 | Espaçamento de texto (WCAG 1.4.12) | Injetar o bookmarklet de espaçamento (line-height 1.5, letter-spacing 0.12em, word-spacing 0.16em) e conferir que nada é cortado. |
| 2.4 | Piso de fonte | Subir textos de 12 px corrido para 13 px (`0.8125rem`); manter 12 px só em rótulos curtos. |
| 2.5 | Leitor de tela | Roteiro manual em `docs/roteiro-leitor-de-tela.md`: VoiceOver (iPhone, Safari) e TalkBack (Android, Chrome), percorrendo Painel → ficha → acompanhar → Resumo → remover → desfazer → Perfil → exportar. Registrar o que é lido em cada passo. |
| 2.6 | Teclado | Teste e2e que percorre cada rota só com Tab/Shift+Tab/Enter/Esc e confere ordem lógica e foco visível em cada parada. |

**Aceite:** testes 2.1–2.3 e 2.6 no CI; roteiro 2.5 executado em aparelho real e anexado ao PR com os problemas encontrados (que viram itens desta fase ou de uma fase 2b).

**Dependência externa:** 2.5 precisa de alguém com iPhone e Android. Não dá para fazer no ambiente do agente.

---

## Fase 3 — Estrutura móvel do Painel e do Comparador

Objetivo: o primeiro resultado aparecer no primeiro viewport do celular. Esta fase muda a cara das telas, então o PR fica em rascunho até alguém aprovar os screenshots.

| # | Correção | Onde | Mudança |
|---|---|---|---|
| 3.1 | Chips de poder em duas linhas no celular | `src/styles.css:2673` (`#painel-power` com `flex-wrap: wrap`) | Abaixo de 600 px: `flex-wrap: nowrap; overflow-x: auto; scroll-snap-type: x proximity`, com máscara de borda à direita indicando continuação. Manter o padrão WAI-ARIA de grupo de botões. |
| 3.2 | Três níveis de filtro (poder → cargo → busca) | `src/views/painel.js:175–215` | Opção A (recomendada): manter poder + busca e mostrar o cargo como chips abaixo da busca só quando o poder tiver mais de um cargo. Opção B: um único seletor "Cargo ou órgão" agrupado por poder. Decidir antes de codar; ver screenshots das duas. |
| 3.3 | Duas barras segmentadas no Comparador | `src/views/comparador.js:208` (`#house-tabs`) | "Câmara / Senado" vira par de chips dentro da lista de votações; a barra principal "Votações / Confrontar / Medidas" fica sozinha. |
| 3.4 | Botão Glossário desalinhado | `src/views/comparador.js:217` | Mover para o cabeçalho da tela (ao lado do `<h1>`), como botão de ícone + rótulo. |
| 3.5 | Desktop com vazio | `src/styles.css` (`#painel-results`, linha ~2716) | A partir de 1100 px, `grid-template-columns: repeat(auto-fill, minmax(420px, 1fr))`; limitar controles a `max-width: 72rem`. |
| 3.6 | Cabeçalho móvel no tema escuro | `src/styles.css` (bloco do header móvel em `[data-theme=dark]`) | Reduzir a área azul-clara (fundo `surface-container` escuro e marca em `primary`), mantendo o ícone da bandeira como assinatura. |

**Aceite:** no Pixel 7, o primeiro cartão do Painel aparece sem rolar; no Comparador, a primeira votação (ou esqueleto) aparece sem rolar; testes e2e existentes de `chooseSection` atualizados; axe 0; aprovação visual registrada no PR.

**Risco:** `tests/e2e/fixtures.mjs` (`chooseSection`) depende de `#painel-power [data-power]` e `#painel-section`. Manter esses seletores ou atualizar a fixture no mesmo PR.

---

## Fase 4 — Desempenho com medição real

Objetivo: medir em produção antes de otimizar, e otimizar só o que a medição mostrar.

| # | Item | Onde | Mudança |
|---|---|---|---|
| 4.1 | Linha de base | Novo `.github/workflows/lighthouse.yml` | Lighthouse CI (3 execuções, mediana) contra a URL de preview do Worker em cada PR e contra `monitor-cidadao.com.br` semanalmente; perfis móvel e desktop. Salvar LCP, CLS, INP (TBT como proxy), bytes e número de requisições como artefato. |
| 4.2 | Cascata de módulos | `scripts/build-public.mjs` | Depois do minify, gerar pelo esbuild (`metafile`) o grafo estático de `src/main.js` + `src/views/painel.js` e injetar `<link rel="modulepreload">` para cada dependência no `index.html` do `dist/`. Sem empacotar: caminhos e `APP_SHELL` não mudam. |
| 4.3 | Shell do service worker | `sw.js` (`APP_SHELL`) | Medir o peso instalado; tirar do pré-cache o que o Painel não usa no primeiro render (`cnpjs.json`, `prefeitos-cidades.json` e `cidades.json` se a medição confirmar) e deixar no stale-while-revalidate existente (`sw.js:78`). Subir `CACHE_NAME`. |
| 4.4 | Cache dos dados estáticos | `_headers` | Depois de conferir com `curl -I` o que produção manda hoje: `/src/data/*` com `Cache-Control: public, max-age=3600, stale-while-revalidate=86400`. JS e CSS continuam revalidando (caminhos sem hash). |
| 4.5 | CLS 0,041 no Painel móvel | `src/views/painel.js`, `src/styles.css` | Reservar altura do cartão e da foto (`aspect-ratio`) e conferir `font-display` das fontes locais. Só se a linha de base de produção mostrar CLS > 0,05. |
| 4.6 | Deploy com 4.062 fotos | `.github/workflows/deploy.yml` | Avaliar cache de `fotos/` no job; baixa prioridade. |

**Aceite:** relatório da linha de base anexado; após 4.2–4.4, LCP móvel em produção igual ou melhor que a base e número de idas e voltas até o primeiro render menor; nenhum teste de CSP ou de `verify-public.mjs` quebrado.

**Dependência externa:** o ambiente do agente não acessa a produção. O Lighthouse precisa rodar no GitHub Actions (4.1 resolve isso).

---

## Fase 5 — Higiene do design system

Objetivo: o detector `impeccable detect src/` sair de 77 achados para perto de zero, para que achados novos apareçam.

| # | Item | Onde | Mudança |
|---|---|---|---|
| 5.1 | Rampa tipográfica real | `DESIGN.md` (bloco `typography`) | Documentar a rampa M3 em uso (display 3.5625/2.8125/2.25rem, headline 2/1.75/1.5rem, title, body, label 0.875/0.75/0.6875rem) ou migrar os 51 literais para variáveis. |
| 5.2 | Cores fora do documento | `src/utilities.css:48–49, 256–259`, `src/styles.css:635, 1309, 2353, 2407` | `rgba(16,185,129,.08)` e `rgba(239,68,68,.08)` viram `color-mix()` de `--secondary`/`--error`; `#009C3B` entra no `DESIGN.md` como cor da marca; sombras usam um token `--scrim`. |
| 5.3 | Bordas laterais coloridas | `src/utilities.css:29–32, 245–247, 250` | Trocar por fundo tonal (`*-container`) + ícone de estado; conferir onde cada classe é usada antes. |
| 5.4 | Tokens mortos | `src/styles.css:113, 121, 265, 273` (`--secondary-c`, `--tertiary-c`) | Remover depois de confirmar que nenhum arquivo os usa (hoje nenhum usa). |
| 5.5 | Vidro e sombras | `src/styles.css` (21 `backdrop-filter`, 30 `box-shadow`) | Manter vidro só no cabeçalho, barra inferior e folha inferior; cartões com superfície tonal sem sombra. |
| 5.6 | Guarda | `.claude/skills/impeccable` | Ligar o hook do detector (`impeccable hooks on`) para avisar em edições futuras. |

**Aceite:** detector com 0 avisos (`warning`) e só sugestões justificadas; `DESIGN.md` atualizado; screenshots sem diferença visual fora dos itens 5.3 e 5.5.

---

## Fora deste plano

- App Expo (`expo-app/`): merece auditoria própria com as mesmas lentes.
- Telas profundas não auditadas (ficha completa, dossiê, cards de compartilhamento): incluir na fase 2 se o roteiro do leitor de tela passar por elas.
