# Relatório: melhorias visuais, de desempenho e de acessibilidade — 19/12/2026

Escopo: PWA web em `src/` (base `main` em `d3ab712`). O app Expo não foi avaliado. Modo de design: **Operar** (o visitante cumpre uma tarefa de consulta), então o foco está em clareza, escaneabilidade e precisão, não em expressão.

## Método e limites

Duas lentes, aplicadas em paralelo sobre o mesmo código:

- **Apple Design (HIG):** lentes de acessibilidade, convenções, visual, interação e escrita. Aplicadas como princípios (a PWA não deve copiar componentes iOS). Referências citadas como `arquivo.md › seção` apontam para a skill `apple-design`; onde não há referência, o texto diz "julgamento".
- **Impeccable `audit`:** cinco dimensões, nota 0–4, mais o detector `impeccable detect src/`.

O que foi medido de fato, com Chromium (Playwright 1.56) contra `server.js` local, sem rede externa, nas 7 rotas (`painel`, `inicio`, `meus-politicos`, `comparador`, `alertas`, `perfil`, `poderes`), em desktop (1280×900) e Pixel 7, nos temas claro e escuro (28 combinações): axe-core (WCAG 2.2 AA + boas práticas), tamanho de alvos interativos, estouro horizontal, CLS/LCP, bytes transferidos, nomes acessíveis e alt de imagens. Screenshots de quatro telas foram lidos a olho.

O que **não** foi feito: teste em aparelho real, leitor de tela (VoiceOver/TalkBack), Lighthouse em produção ou medição com rede real (o host de produção não está acessível deste ambiente), teste com texto ampliado nas configurações do sistema, e as telas profundas (ficha completa, dossiê, cards de compartilhamento). Os números de desempenho são de `localhost`, sem compressão nem CDN: servem para comparar rotas e achar desperdício, não como LCP de produção.

## Placar (Impeccable)

| # | Dimensão | Nota | Achado principal |
|---|----------|-----:|------------------|
| 1 | Acessibilidade | 3 | Axe sem violações em 28 combinações; falta provar texto ampliado, leitor de tela e alguns alvos de 40px |
| 2 | Desempenho | 3 | Shell leve (minificado ~67 KB gz de JS, 12 KB gz de CSS); cascata de 28 módulos e `no-store` no servidor local |
| 3 | Tema e tokens | 3 | Sistema de tokens sólido; 10 cores e 6 raios fora do `DESIGN.md`; sombras e vidro espalhados |
| 4 | Responsivo | 3 | Sem estouro horizontal em nenhuma rota; chips quebram em duas linhas e a lista de filtros ocupa muito do primeiro viewport móvel |
| 5 | Integridade da implementação | 3 | Poucas falhas isoladas: marcador de `<summary>` cortado, `transition: all`, bordas laterais coloridas |
| | **Total** | **15/20** | **Bom: endereçar as dimensões mais fracas** |

O resultado do axe é bom, mas não prova acessibilidade: ele cobre cerca de um terço dos critérios WCAG. A suíte `tests/e2e/a11y.spec.mjs` já faz o mesmo e passa.

## Resultados medidos

| Medida | Resultado |
|---|---|
| Violações axe (WCAG 2.2 AA + best-practice) | **0** nas 28 combinações rota × viewport × tema |
| Estouro horizontal | Nenhum |
| `lang`, um `<h1>` por tela, botões e links sem nome | `pt-BR`, 1 `<h1>`, 0 sem nome |
| Alvos < 24 px (limite AA 2.5.8) | Links de texto em `meus-politicos` (126×19), `alertas` (105×19) e `poderes` (158×14): são links dentro de frases, exceção "inline" da WCAG; os de `poderes` merecem conferência |
| Alvos entre 24 e 44 px | 5 chips de filtro por poder no Painel (altura ≈ 40 px) e 1 campo em Alertas; passam no AA, abaixo da meta de 44 px do próprio `PRODUCT.md` e da HIG |
| Menor fonte de texto na tela | 12 px (14 px em Alertas) |
| CLS | 0 em 6 rotas; **0,014** (desktop) e **0,041** (celular) no Painel |
| Peso por rota (dev, sem compressão) | 463–571 KB e 36–46 requisições; `poderes` é a mais pesada (579 nós no DOM) |
| Painel: composição | 28 módulos JS (293 KB), 2 CSS (90 KB), 3 fontes (87 KB), `executivo.json` (44 KB) |
| Build de produção | JS minificado total 218 KB (67 KB gzip), CSS 65 KB (12 KB gzip), 4.257 arquivos, 12,5 MiB, das quais fotos 4.062 arquivos |
| Detector Impeccable | 77 achados: 51 tamanhos de fonte e 6 raios fora do `DESIGN.md`, 10 cores sem token, 2 fontes (ícones) fora do documento, **8 bordas laterais coloridas** (`side-tab`) |

## Acessibilidade (prioridade principal)

### Alta

1. **Marcador do `<summary>` "Filtrar por tema (opcional)" é cortado na borda esquerda no celular.** Visível no screenshot do Comparador: o triângulo encosta em x=0. Causa provável: `list-style-position: outside` em `.comparador-themes-wrap > summary` (`src/styles.css:2706`) dentro de um contêiner sem recuo. Correção: usar `list-style: none` com um ícone próprio à direita (como no Material) e área de toque de 44 px. Referência: `disclosure-controls.md › Disclosure triangles` (julgamento sobre o ícone próprio). Evidência: screenshot lido, não medido por axe.
2. **Alvos de toque de 40 px nos chips de poder e nas ações circulares de card.** O produto declara 44 px (`PRODUCT.md`, `DESIGN.md › button-primary 44px`) e o `README` promete "área clicável de 44px sem mudar o visual". Medido: 5 chips do Painel abaixo de 44 px em desktop e celular. Correção: `min-block-size: 44px` com `padding` ou pseudo-elemento `::after` expandido; no desktop, manter 32–36 px é aceitável se houver espaço entre os alvos. Referência: `accessibility.md › Mobility` (44×44 pt padrão, 28×28 pt mínimo em iOS).
3. **Prova de texto ampliado ausente.** Há muitos tamanhos em `rem` (bom), mas o menor texto na tela é 12 px, e 51 `font-size` literais saem da rampa do `DESIGN.md`. A HIG pede que a hierarquia sobreviva aos maiores tamanhos (`typography.md › Supporting Dynamic Type`). Correção: teste e2e com `Emulation` de fonte 200% e `zoom` 400% no viewport 320 px (WCAG 1.4.4 e 1.4.10), e piso de 0,8125rem (13 px) para texto corrido. Evidência: **não testado**.
### Média

4. **Conclusão do carregamento não é anunciada.** O esqueleto já é `role="status"` com `aria-live="polite"` (`src/ui.js:457`), então "Carregando votações…" é lido. Quando a lista chega, o esqueleto é substituído e a região viva sai do DOM junto; só a falha parcial e o vazio têm `role="status"` próprio (`src/views/comparador.js:461, 511`). Quem usa leitor de tela ouve "carregando" e depois silêncio. Correção: uma região `role="status"` fixa por tela, fora da lista, que recebe "N votações carregadas" ou a falha. Referência: `loading.md › Best practices` e `feedback.md › Best practices`. Evidência: leitura de código, sem leitor de tela.

5. **Placeholder e campo parecem desativados.** O `.input` (`src/styles.css:1145`) tem fundo `surface-container-highest` (#d5dcde, mais escuro que o solo) e placeholder em `on-surface-variant` (6,29:1, ok). O problema não é contraste, é leitura: o campo parece desabilitado ao lado de cartões brancos. Correção: fundo `surface-container-lowest` (branco) mantendo o contorno `outline` (4,65:1 sobre branco; passa 3:1 de componentes não textuais). Referência: `text-fields.md › Best practices` (a aparência é julgamento).
6. **Cor de contorno `--outline` (#6a7680) tem 3,58:1 sobre `surface-container-high`.** Passa em 3:1 (SC 1.4.11), mas só por pouco; não use como cor de texto (4,24:1 sobre o solo falha 4,5:1). Correção: manter só em contornos e documentar no `DESIGN.md`. Os tokens `--secondary-c` (#4a8f78, 3,49:1) e `--tertiary-c` (#c48a1a, 2,74:1) **não são usados como cor de texto** (verificado por busca); o relatório de 15/12 já não vale para eles, mas ambos podem ser removidos.
7. **Texto corrido com espaçamento entre letras positivo.** `.body-large` e vários rótulos usam `letter-spacing: 0.5px` (≈ 0,03 em a 16 px); as datas "06/01/2027 a 05/01/2031" ficam visivelmente frouxas. A HIG reduz o espaçamento conforme o texto cresce (`typography.md › Tracking values`; a aplicação à Public Sans é julgamento). Correção: 0 no corpo, 0,01–0,02 em somente em rótulos em caixa baixa de 12 px.
8. **Botão destrutivo é o mais forte da tela.** No cartão do Resumo (tema escuro), a lixeira é um círculo vermelho sólido, mais chamativo que "Ver ficha". Remover da lista é desfazível pelo snackbar. Correção: contorno com ícone vermelho (ou menu "Mais") e manter o vermelho cheio só para exclusão irreversível. Referência: `buttons.md › Role`: "Don’t assign the primary role to a button that performs a destructive action".
9. **Links curtos dentro de parágrafos com altura de 14–19 px** em `poderes` e `meus-politicos`. Dentro de frases é exceção da WCAG, mas confira se algum está em linha própria ou em lista; se estiver, é alvo isolado e precisa de 24 px (AA) e 44 px (meta).

### Já correto (manter)

Zero violações axe nos dois temas; `prefers-reduced-motion`, `prefers-contrast` e `prefers-reduced-transparency` tratados; foco visível global (`:focus-visible`, 2 px `primary`, deslocamento de 2 px); "Pular para o conteúdo"; diálogos com foco preso e `inert`; abas WAI-ARIA; `lang="pt-BR"`; nenhum botão sem nome; ícones `aria-hidden`.

## Visual

1. **Painel móvel gasta o primeiro viewport em filtros.** No Pixel 7, o título, cinco chips em duas linhas (o "Contas" fica sozinho), uma segunda barra segmentada e o campo de busca ocupam quase toda a tela antes do primeiro cartão. São três níveis de filtro (poder → cargo → busca). Correção: transformar os chips de poder em uma única linha rolável com máscara de borda, ou fundir poder e cargo em um seletor único; manter busca visível. Referência: `layout.md › Visual hierarchy` e `searching.md`. Julgamento de design, sem teste com usuários.
2. **Duas barras segmentadas empilhadas no Comparador** ("Votações / Confrontar / Medidas" e "Câmara / Senado"), mais o botão "Glossário" desalinhado ao lado do campo de busca. Correção: a segunda vira filtro dentro da lista (chips), e o Glossário vai para o cabeçalho da tela. Relaciona-se ao achado P1 do relatório de 15/12 (Comparador com quatro tarefas), já parcialmente tratado.
3. **Desktop com vazio à direita e abaixo.** O Painel tem um único cartão e ocupa 960 px de largura útil com muito espaço; os controles esticam até a borda. Correção: limitar a largura de leitura e, para listas, usar duas colunas de cartões a partir de 1100 px.
4. **Direção da marca competindo no cabeçalho.** O ícone `icon.svg` (verde, amarelo e azul da bandeira) é o único ponto de cor quente sobre um shell azul-tinta, e no tema escuro o cabeçalho móvel vira um bloco azul-claro grande. Aceitável, e é a assinatura do produto (`DESIGN.md › Brand Commitments`); a recomendação é só reduzir o cabeçalho escuro e manter o bloco claro mais baixo.
5. **Bordas laterais coloridas** (`src/utilities.css:29–32, 245–247, 250`): oito regras `border-left: 3–4px` para estados. É o padrão que o detector marca como `side-tab`. Alternativa: ícone de estado + texto, e fundo tonal (`*-container`), como o `DESIGN.md` já define para o âmbar.
6. **Deriva do `DESIGN.md`:** 51 tamanhos de fonte, 6 raios e 10 cores fora do documento (`#009C3B` da bandeira, `rgba(16,185,129,.08)` e `rgba(239,68,68,.08)` em `utilities.css:256–259`, `#00531b`). Correção: atualizar o `DESIGN.md` com a rampa real (a do M3 está em uso) ou migrar para tokens. Sem isso o detector gera ruído e esconde achados novos.
7. **Sombras e vidro.** 30 `box-shadow` e 21 `backdrop-filter` em `styles.css`. A maior parte já cai para sólido em `prefers-reduced-transparency`, o que é bom. Reservar vidro para cabeçalho e barra inferior (camada flutuante funcional, `liquid-glass.md › Where the material belongs`; aplicar aos cartões é julgamento) e usar superfícies tonais nos cartões.

## Desempenho

1. **Cascata de módulos.** 28 módulos ES são pedidos no Painel; `modulepreload` cobre só `main.js` e `painel.js`. Em produção a conexão HTTP/2 da Cloudflare ameniza, mas a profundidade de importação continua sendo uma cascata de ida e volta no primeiro acesso frio. Correção: gerar no `build:public` uma lista de `modulepreload` para o grafo da rota padrão (ou empacotar o shell em um arquivo e manter as views em `import()`), e comparar com Lighthouse em produção. Hoje isso é inferência a partir do local; a medição real fica pendente.
2. **Cache de `src/*` e `fonts/*`.** `_headers` define cache longo só para fontes e `no-cache` para `sw.js` e manifesto; JS, CSS e JSON dependem do padrão da plataforma. Como os caminhos não têm hash, um `Cache-Control` imutável não é possível sem renomear; a alternativa segura é `stale-while-revalidate` curto para `src/data/*.json` (dados gerados 2 vezes por mês). Verificar com `curl -I` em produção antes de mudar.
3. **Service worker pré-armazena 36 arquivos** (`APP_SHELL`, `CACHE_NAME = monitor-cidadao-v54`), incluindo todos os JSON do Executivo, cidades e prefeitos. Isso garante o offline do Painel, mas alonga a primeira instalação. Medir o peso do shell instalado e considerar mover `cidades.json`, `prefeitos-cidades.json` e `cnpjs.json` para cache sob demanda (já existe estratégia stale-while-revalidate em `sw.js:78`).
4. **`poderes` tem 579 nós** e é a rota mais pesada (571 KB). Aceitável hoje; cuidado ao adicionar a despesa por função. Se a lista passar de ~1.000 nós, virtualizar ou paginar.
5. **CLS de 0,041 no Painel móvel** (bom: abaixo de 0,1). A fonte provável é a troca de fonte ou a chegada do cartão com foto. Medir em produção com `font-display` e reservar a altura do cartão; baixa prioridade.
6. **Imagens:** as fotos são de 96×134 (~3 KB), com `loading="lazy"` e dimensões; só os dois `icon.svg` do shell não são lazy, o que é correto. Sem ação.
7. **Movimento.** Há 10 `@keyframes`, três animações infinitas (spinner, brilho do esqueleto em `ease-in-out`) e um `transition: all .25s` em `utilities.css:253`. Sob `prefers-reduced-motion` há uma trava global de 1 ms (`styles.css:2262`) com exceções que mantêm o spinner e trocam deslizamentos por crossfade, e o brilho do esqueleto é desligado (`styles.css:2572`). Está coberto. Correção restante: nomear a propriedade no `transition: all` (`background-color, width`). Referência: `motion.md › Best practices`.
8. **Repositório:** 12,5 MiB publicados, dos quais 4.062 fotos. Não é problema de execução (carregamento sob demanda), mas o CI e o deploy sobem tudo; vale um cache de fotos incremental no `deploy.yml`.

## Sequência sugerida

1. **Acessibilidade imediata (PR pequeno):** marcador do `<summary>`, alvos de 44 px nos chips, campo de busca com contorno, botão destrutivo em contorno, região `role="status"` fixa que anuncia a conclusão das listas.
2. **Prova:** teste e2e de zoom 400% / fonte 200% e uma passada com VoiceOver (iOS) e TalkBack. Sem isso a nota de acessibilidade fica em 3.
3. **Estrutura do Painel e do Comparador no celular:** uma linha de filtros, uma barra segmentada por tela, Glossário no cabeçalho.
4. **Desempenho com medição real:** Lighthouse e WebPageTest em `monitor-cidadao.com.br` (rodar de um ambiente com acesso), comparar a cascata de módulos, `modulepreload` gerado no build.
5. **Higiene do design system:** atualizar `DESIGN.md` com a rampa tipográfica e as cores reais; remover `--secondary-c`, `--tertiary-c`, as bordas laterais e `transition: all`.

## Dependências e riscos

- Mudar `index.html` ou a lista de módulos exige subir `CACHE_NAME` em `sw.js` (hoje `v54`) e conferir `scripts/verify-public.mjs`.
- Mudar `_headers` exige conferir a CSP em `tests/e2e/fixtures.mjs` (`contentSecurityPolicy()`).
- As recomendações de texto ampliado e de leitor de tela dependem de teste manual em aparelho; este relatório não as comprova.
