# Relatório anti-vício de design — 19/12/2026 (tarde)

Escopo: PWA web em `src/` (base `main` em `58d63fc`, depois da aba Judiciário, do rodapé com dados da empresa e do bloco de anúncio). O app Expo não foi avaliado. Modo da superfície: **Operar** (consulta pública). Operação da skill `anti-vicio-design`: **auditoria** (seção 14.2, nota sobre 28), com a crítica de vícios do catálogo. Este relatório não altera código.

Base de comparação: [relatório visual, de desempenho e de acessibilidade da manhã](relatorio-visual-desempenho-acessibilidade-2026-12-19.md) e o plano em 5 fases já mesclado. O que aquele relatório apontou e já foi corrigido aparece só na seção "Já corrigido"; os achados abaixo são novos ou continuam abertos.

## Método e o que foi verificado

- **Render (verificado):** Chromium headless contra `server.js` local, sem rede externa (as APIs públicas e o Google ficam bloqueados), service worker bloqueado. 7 telas — Painel, Painel › Judiciário, Resumo, Comparador, Alertas, Perfil, Política de Cookies — em desktop (1280×900) e celular (412×915, toque), temas claro e escuro: **28 capturas de página inteira**, lidas a olho. Em cada uma: axe-core (WCAG 2.2 AA + boas práticas), alvos interativos abaixo de 44 px, tamanhos de fonte renderizados, estouro horizontal, número de `<h1>`.
- **Scripts da skill (verificado):** `contrast.py --css src/styles.css --auto` (32 pares de tokens, claro e escuro), `scan_vices.py src index.html`, `design_budget.py` sobre os três CSS.
- **Inferido do código:** tudo marcado "inferido" abaixo.
- **Não feito:** aparelho real, leitor de tela, zoom de 200 %/400 %, produção (o host não responde deste ambiente), anúncio preenchido (o iframe do Google não carrega sem rede). As datas em Alertas aparecem como `mm/dd/yyyy` porque o navegador de teste está em inglês; em pt-BR o controle nativo mostra `dd/mm/aaaa` (não é achado).
- **Limite das capturas:** a barra inferior do celular e o rodapé fixo aparecem no meio das capturas de página inteira; isso é efeito da captura, não do app.

## Placar (auditoria, 0–4 por dimensão)

| # | Dimensão | Nota | Motivo principal |
|---|---|---:|---|
| 1 | Acessibilidade | 3 | axe 0 violações em 28 combinações; contraste 32/32 pares AA; falta prova de zoom e leitor de tela; links soltos de 19 px |
| 2 | Estrutura visual | 2 | Controles vazios ou de uma opção só (Consultas salvas, aba única "Judiciário"), filtros antes do vazio em Alertas, pedido de anúncio repetido em toda tela |
| 3 | Tema e tokens | 3 | Contraste dos tokens passa nos dois temas; 20 tamanhos de fonte, 6 pesos e 15 raios distintos no CSS |
| 4 | Responsivo e toque | 3 | Sem estouro horizontal; bloco de anúncio encosta nas bordas no celular |
| 5 | Performance | 3 | Sem `transition: all`; duas transições de `width` restantes; `100vh` sempre com `dvh` |
| 6 | Integridade e honestidade | 3 | Nenhum vício de piso; jargão "roster" na interface, termos trocados ("aparelho"/"dispositivo"), título da tela difere do menu |
| 7 | Perenidade | 3 | Identidade "Placa de Transparência" sustentada por estrutura, não por efeito; vidro só no cabeçalho, com fallback |
| | **Total** | **20/28** | **Bom (faixa 19–24)** |

Contagem por severidade: **P0: 0 · P1: 3 · P2: 8 · P3: 6.**

Os três críticos: o pedido de anúncio aparece em todas as telas e duplica o controle do Perfil; "Consultas salvas" parece um título solto com um vazio embaixo; a barra de cargo mostra uma aba única ("Judiciário") que não escolhe nada.

## Resultados medidos

| Medida | Resultado |
|---|---|
| Violações axe | **0** em 28 combinações (7 telas × 2 viewports × 2 temas) |
| Contraste dos tokens (`contrast.py`) | 32 pares, **0 reprovados** (AA), claro e escuro |
| Estouro horizontal | Nenhum |
| `<h1>` por tela | 1 em todas |
| Fontes renderizadas | 13, 14, 15, 15,5, 16, 18, 20, 22 e 28 px (9 tamanhos; 15 e 15,5 só no desktop) |
| Alvos < 44 px | Links em linha de 19 px (Perfil, Cookies, "Painel Público" em Alertas); 4 campos de data de 32 px de altura em Alertas |
| `scan_vices.py` | 0 P0, 0 P1, 9 P2, 6 P3 — conferidos um a um na seção "Pistas do scanner" |
| `design_budget.py` | 7 métricas acima do orçamento: 20 tamanhos de fonte (meta 7), 6 pesos (4), 3 famílias (2), 15 raios (4), 7 sombras (3), 9 durações (4), 7 matizes (4) |

## Achados

Formato: **local** · evidência · por que importa · correção · esforço (P = até 1 h, M = meio dia, G = um dia ou mais).

### P1 — antes do próximo deploy

**1. Pedido de anúncio em todas as telas, inclusive onde já existe o controle.**
Local: `src/ads.js` (`paint`, texto em `.ad-ask`), montado por `src/main.js:179` (`#ad-root`) em todas as rotas.
Evidência (verificado): o bloco "Publicidade" com 45 palavras e dois botões aparece nas 7 telas. No Perfil, ele repete a seção "Anúncios" logo acima, com o mesmo botão "Permitir anúncios"; na Política de Cookies, repete o que a página explica.
Por quê: a pessoa vê a mesma pergunta em cada tela até responder, e o texto mais longo da tela é o de publicidade, não o de dados. Fere Propósito e Contenção; a dupla pergunta no Perfil confunde sobre qual controle vale.
Correção: não pintar o bloco em `perfil` e `cookies` (eles já têm o controle e a explicação); encurtar o pedido para uma frase com link ("Permitir anúncios não personalizados do Google? Detalhes na Política de Cookies.") mantendo os dois botões com o mesmo peso, como exige a política. Manter o bloco fora de `<main>`. Esforço: P.

**2. "Consultas salvas" parece um título solto com um vazio embaixo.**
Local: `src/saved-views.js:9–10` (`<details class="settings-section saved-views">`) e `src/styles.css:2779` (`.saved-views > summary { display: flex }`), no Painel e no Comparador.
Evidência (verificado): nas capturas, "Consultas salvas" aparece em cinza, sem seta, seguido de ~40 px vazios e um fio; não há indicação de que abre. O `display: flex` remove o marcador nativo do `<summary>`, e nenhum ícone o substitui (o `summary` de "Filtrar por tema" ganhou a seta própria; este não).
Por quê: um controle que não parece controle (Honestidade de aparência) e espaço sem conteúdo entre os filtros e a busca, logo na primeira dobra do celular.
Correção: reutilizar a seta de `.comparador-themes-wrap > summary::after` (mesma regra, mesma rotação no `[open]`), cor `on-surface` em vez de `--muted`, e tirar o recuo/borda de `.settings-section` quando fechado. Alternativa mais enxuta: mover "Consultas salvas" para depois dos resultados. Esforço: P.

**3. Barra de cargo com uma opção só.**
Local: `src/views/painel.js:26–29` (`TAB_SECTIONS`) e a renderização em `:214–220`.
Evidência (verificado em Judiciário; Contas inferido pela mesma regra, já que o grupo tem só `orgaos`): ao escolher "Judiciário", a barra segmentada mostra uma única aba "Judiciário", que no desktop ocupa a largura inteira como uma pílula vazia; o órgão de fato se escolhe no `<select>` "Órgão do Judiciário" logo abaixo.
Por quê: um segundo nível de navegação que não navega (teste de remoção: tirar a barra não perde nada) e repete o rótulo do chip acima.
Correção: não renderizar a barra quando o grupo tem uma só seção (`items.length < 2`), e deixar o `<select>` de órgão ocupar o lugar dela. Conferir `chooseSection` em `tests/e2e/fixtures.mjs`, que hoje clica na aba. Esforço: P.

### P2 — próximo passe

**4. Bloco de anúncio encosta nas bordas no celular e reserva altura vazia.**
Local: `src/ads.css:2–12` (`.ad-slot`: `max-width: 44rem; margin: 3rem auto 0; min-height: 15rem`).
Evidência (verificado): no celular (412 px) a borda do bloco vai de x=0 a x=412, sem a margem lateral que o conteúdo tem; no desktop o pedido de consentimento deixa ~70 px vazios no fim do cartão por causa do `min-height`, e o bloco fica alinhado à coluna de conteúdo pela esquerda, mais estreito que ela.
Correção: `margin-inline: max(1rem, auto)` (ou `width: min(44rem, calc(100% - 2rem))`, como já faz a regra do estado não preenchido) e aplicar o `min-height` só a `.ad-body`, que já o tem. Esforço: P.

**5. Alertas: cinco filtros antes do estado vazio.**
Local: `src/views/alertas.js` (filtros, texto de histórico e "Consultas salvas" antes da lista).
Evidência (verificado): sem alertas, a tela mostra busca, tipo, pessoa, duas datas, "Limpar filtros", o aviso de retenção e "Consultas salvas" — e só depois "Nenhum alerta ainda".
Por quê: filtro sem nada para filtrar é um controle que não altera os dados exibidos (vício 27, de forma branda) e empurra a orientação útil ("acompanhe parlamentares no Painel Público") para fora da primeira dobra.
Correção: com zero alertas no histórico, esconder filtros, retenção e consultas salvas e mostrar o vazio logo abaixo de "Verificar agora"; com alertas, manter como está. Esforço: P.

**6. Jargão "roster" na interface.**
Local: `src/views/politicos.js:84` (`Fora do roster atual`).
Evidência (verificado no Resumo): chip âmbar "Fora do roster atual" no cartão.
Por quê: termo em inglês, de bastidor, numa interface pt-BR para cidadão; o âmbar sinaliza alerta sem explicar o quê.
Correção: "Fora da lista atual da Câmara" (ou "Sem mandato na lista atual"), com o motivo no `title`/texto de apoio. Esforço: P.

**7. Mesmo fato com dois nomes.**
Local: `src/main.js:117` ("Dados neste aparelho"), `src/main.js:191` e `src/views/perfil.js:94` ("Dados só neste dispositivo"), `src/views/perfil.js:56` ("Dados neste aparelho").
Por quê: Consistência — "aparelho" e "dispositivo" para a mesma coisa, às vezes na mesma tela (cabeçalho e rodapé).
Correção: escolher "aparelho" (já majoritário no texto do produto e da política) e trocar os três. Esforço: P.

**8. Título da tela não bate com o menu no Comparador.**
Local: `src/views/comparador.js:186, 201` (`<h1>Votações</h1>`), menu "Comparador".
Evidência (verificado): o item ativo diz "Comparador" e a tela abre com "Votações"; trocar de job muda o `<h1>`.
Correção: manter "Comparador" (ou renomear o item do menu para "Votações") e usar o job como subtítulo. Esforço: P.

**9. Duas barras segmentadas empilhadas no Comparador (aberto desde a auditoria da manhã, Visual 2, só em parte).**
Local: `src/views/comparador.js` (jobs + `#house-tabs`).
Evidência (verificado): "Votações / Confrontar / Medidas" e, logo abaixo, "Câmara / Senado", com o mesmo desenho. O Glossário já foi para o cabeçalho.
Correção: transformar "Câmara / Senado" em chips de filtro junto da busca, para que só a barra de tarefa tenha forma de abas. Esforço: M.

**10. Indicador de seleção duplicado.**
Local: abas segmentadas (`.segmented button.on` + `.tab-ind`).
Evidência (verificado): "Presidência" ativa tem pílula branca **e** sublinhado; o chip de poder ativo tem só fundo tonal.
Por quê: dois sinais para um estado, e um terceiro tratamento para o nível acima. Contenção e Consistência.
Correção: escolher um sinal (pílula tonal ou sublinhado) para as abas e manter o tonal nos chips. Esforço: M (toca o indicador animado `.tab-ind`).

**11. Orçamento de variação estourado (sistêmico).**
Local: `src/styles.css`, `src/utilities.css`, `src/ads.css`.
Evidência (verificado por `design_budget.py`): 20 tamanhos de fonte, 6 pesos (400, 500, 600, **650**, 700, 800), 15 raios, 9 durações. Renderizados: 9 tamanhos, incluindo 15 e 15,5 px só no desktop (`u-fs-15`, `u-fs-15_5`) e utilitários `u-fs-10`, `u-fs-10_5`, `u-fs-11`, `u-fs-11_5`, `u-fs-14_5` em uso nos JS.
Por quê: é um problema só (falta de rampa), não vinte. Tamanhos a meio pixel não se distinguem a olho e geram deriva a cada tela nova.
Correção: rampa de 6–7 passos (12, 13, 14, 16, 20, 24, 28) e 3 pesos (400, 600, 700); mapear os utilitários fora da rampa para o passo vizinho e apagar os que sobrarem; raios em 3 tokens (pequeno, médio, cheio). Atualizar `DESIGN.md`. Esforço: G.

### P3 — polimento

12. **Transições de `width`.** `src/styles.css:2651` (`.tab-ind.ready`) e `src/utilities.css:244` (`.step-dot`) animam `width`, que recalcula layout. Trocar por `transform: scaleX()` com `transform-origin: left`. Esforço: P.
13. **"&" em títulos.** Perfil: "Backup & Portabilidade", "Privacidade & LGPD". Usar "e". Esforço: P.
14. **"Próximos eventos oficiais (anexo)"** no Resumo (`Agenda da Câmara`): "(anexo)" não diz nada a quem lê. Remover ou dizer o que é. Esforço: P.
15. **Rótulo "PUBLICIDADE" em caixa alta com tracking** (`src/ads.css:13`). É o vício 3 (eyebrow), mas aqui o rótulo é exigência de transparência e não decoração; manter, com caixa normal ("Publicidade") para alinhar ao resto da interface. Esforço: P.
16. **Links soltos de 19 px.** "Painel Público" no vazio de Alertas e "Perfil"/"ANPD" na Política de Cookies estão dentro de frases (exceção da WCAG 2.5.8), mas no celular ficam isolados em linha; aumentar `padding-block` dos links em parágrafo para chegar a 24 px. Esforço: P.
17. **Campos de data com 32 px de altura** em Alertas (4 controles). Passam no AA (24 px), abaixo da meta de 44 px do produto. Igualar ao `.input` (`min-height: 2.75rem`, 44 px). Esforço: P.

## Pistas do scanner conferidas e descartadas

| Pista | Local | Veredito |
|---|---|---|
| `MOB-100VH` ×3 | `styles.css:507, 600, 607` | Falso positivo: cada `100vh` tem a linha `100dvh` em seguida |
| `A11Y-OUTLINE` | `styles.css:1177` (`.input`) | Falso positivo: `.input:focus` (`:1189`) desenha o anel |
| `A11Y-OUTLINE` | `styles.css:2066` (`.modal`) e `:2507` (`.focus-target`) | Intencional: contêiner que recebe foco por script; o foco dos controles internos continua visível |
| `VIC-10-GLASS` ×5 | `styles.css:1954–1976` | Aceito: vidro só no cabeçalho flutuante, com fundo sólido de fallback e desligado ao rolar e em `prefers-reduced-transparency` |
| `VIC-13-EMOJI` | `views/cookies.js:98` | Falso positivo: `⋮ ☰ ⋯` descrevem os menus reais dos navegadores |
| `HON-FAKE-RANDOM` | `store.js:161` | Falso positivo: `Math.random()` só compõe o id de uma consulta salva |
| `MOV-LAYOUT-ANIM` ×2 | `styles.css:2651`, `utilities.css:244` | Real, baixo impacto: achado 12 |

## Já corrigido desde a auditoria da manhã (não repetir)

- Marcador de "Filtrar por tema" cortado no celular: agora seta própria à direita.
- Chips de poder com 40 px: nenhum chip abaixo de 44 px nas capturas.
- Campo de busca com cara de desativado: fundo claro com contorno.
- Lixeira vermelha sólida no Resumo: agora contorno com ícone vermelho; vermelho cheio só em "Apagar dados locais" (irreversível).
- Bordas laterais coloridas (8 regras `border-left`) e `transition: all`: zero ocorrências.
- Glossário do Comparador: foi para o cabeçalho da tela.

## O que funciona (manter)

- **Piso sólido:** 0 violações axe nas 28 combinações, 32/32 pares de contraste AA nos dois temas, um `<h1>` por tela, nenhum estouro horizontal.
- **Honestidade:** fonte e data de conferência ao lado de cada lista ("Wikipédia (Supremo Tribunal Federal), conferida com o portal do STF · 14/10/2026"), cadeira vaga do STF explicada em texto em vez de omitida, aviso de que gasto "não indica irregularidade". Nenhum vício de piso (ao vivo falso, filtro morto, dado inventado).
- **Identidade própria:** azul-tinta, Public Sans/Archivo, bandeiras estaduais como marcador de origem e o âmbar reservado a estado. Não cai em nenhum dos visuais genéricos do teste de calibração; o produto se reconhece sem o logo.
- **Rodapé da empresa:** razão social, CNPJ, endereço e telefones em `<address>`, com `tel:` e hierarquia discreta; não compete com o conteúdo.

## Fases de correção sugeridas

| Fase | Achados | Esforço | Risco |
|---|---|---|---|
| **A. Limpeza da primeira dobra** | 1, 2, 3, 4, 5 | ~1 dia | Baixo; ajustar `chooseSection` e o e2e de anúncios |
| **B. Texto e consistência** | 6, 7, 8, 13, 14, 15 | ~2 h | Mínimo; conferir `integrity-copy.test.mjs` |
| **C. Navegação do Comparador e seleção** | 9, 10, 12 | ~1 dia | Médio: indicador animado e testes de abas |
| **D. Sistema tipográfico e tokens** | 11, 16, 17 | 1–2 dias | Médio: mexe em muitas telas; rodar axe e capturas antes/depois |

Ordem recomendada: A → B → C → D. A fase A tira o que mais pesa na primeira impressão (pedido repetido, controles vazios) com alterações pequenas; a D é a que mais rende a longo prazo, mas toca o CSS inteiro.

## Dependências

- Mudar o shell (`index.html`, `main.js`, CSS carregado no primeiro render) exige subir `CACHE_NAME` em `sw.js`; conferir o valor em `main` antes.
- O bloco de anúncio tem testes próprios (consentimento, iframe com sandbox) e a CSP em `_headers`; a fase A não muda a CSP.
- Zoom de 200 %/400 % e leitor de tela continuam sem prova (pendência da manhã, `docs/roteiro-leitor-de-tela.md`).
