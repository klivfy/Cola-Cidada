# Fase 5 — medição depois do #99

**Data:** 19/12/2026, 15:25 (America/Sao_Paulo)  
**Alvo medido:** `https://monitor-cidadao.klivfy-open-source.workers.dev/`  
**Commit servido em `/version.json` durante a medição:** `e5b80d3` (merge do #106).  
O domínio `monitor-cidadao.com.br` respondeu 403 a este ambiente; a URL `workers.dev` é a mesma publicação verificada pelo deploy.

## Leitor de tela

O roteiro em `docs/roteiro-leitor-de-tela.md` pede VoiceOver no iPhone e TalkBack no Android. Este ambiente não tem aparelho real. A tabela de registro continua vazia. A fase 5 não fecha sem essa passagem.

## Estresse de troca de rota

Chromium, viewport 412×915, rede real até o `workers.dev`. Três voltas por Painel, Resumo, Comparador, Alertas, Perfil, Quem acompanho e Gastos por Poder. Cada passo esperou o `h1` da tela.

| Medida | Resultado |
|---|---|
| Trocas | 21 |
| Mediana até o `h1` | 49 ms |
| Máximo | 364 ms (primeira abertura do Comparador) |
| Erro de página | nenhum |
| Troca acima de 1 s | nenhuma |

Na troca rápida, pedidos de votações da Câmara e do Senado apareceram como falha de rede. A tela seguinte mesmo assim abriu. Isso combina com o cancelamento da consulta anterior; não reproduziu a lentidão generalizada do teste de 18/12.

Limite: a sessão não acompanhou várias pessoas nem abriu o Painel com lista longa. O primeiro acesso frio ficou na medição do Lighthouse.

## Lighthouse

Lighthouse 12, mediana de 3 execuções válidas. Duas execuções iniciais falharam com `NO_NAVSTART` e foram repetidas; a mediana abaixo usa só execuções sem esse erro.

| Métrica | Celular | Desktop |
|---|---|---|
| Desempenho | 99 | 100 |
| Acessibilidade | 100 | 100 |
| Boas práticas | 100 | 100 |
| FCP | 1388 ms | 361 ms |
| LCP | 1891 ms | 457 ms |
| TBT | 13 ms | 0 ms |
| CLS | 0,016 | 0,006 |
| Peso transferido | 219 KiB | 219 KiB |
| Pedidos (uma execução) | 47 | 47 |

## O que isso decide

A fase 6 só entra com ganho medido. Nesta medição o `workers.dev` não mostrou a lentidão generalizada: LCP de celular abaixo de 2 s, TBT baixo e troca de tela abaixo de 400 ms. Empacotar o Painel, fatiar o CSS, cachear votos em IndexedDB ou criar proxy de borda fica parado até uma medição pior, em aparelho e rede reais.

O leitor de tela em aparelho continua pendente. As fases 7 em diante não dependem dessa medição de desempenho.

## Continuação em 19/12/2026, 15:56 (America/Sao_Paulo)

A publicação andou. `/version.json` no `workers.dev` servia `fe39185` (merge do #111). `monitor-cidadao.com.br` continuou em 403 neste ambiente, com o desafio da Cloudflare. A medição abaixo é de novo no `workers.dev`.

### Lista longa e várias pessoas acompanhadas

Chromium, viewport 412×915, rede real. O Painel abriu em Presidência. A sessão filtrou Legislativo, abriu a aba Câmara, esperou a primeira página e pediu “Mostrar mais” até 120 cartões de deputados.

| Medida | Resultado |
|---|---|
| Abertura fria até o `h1` | 221 ms |
| Primeira página da Câmara | 302 ms |
| Até 120 cartões | 589 ms |
| Pessoas acompanhadas pela ficha | 6, sem erro |
| Resumo com essas 6 pessoas | 118 ms |
| Quem acompanho | 86 ms; os 6 nomes apareceram |
| 21 trocas de rota depois disso | mediana 80 ms, máximo 93 ms, nenhuma acima de 1 s |
| Erro de página | nenhum |

Na sessão rápida, 354 pedidos à Câmara ou ao Senado falharam. Uma passagem mais lenta, logo depois, com as mesmas trocas de rota, não registrou falha. As telas abriram nas duas passagens. Esta continuação não classificou cada uma das 354 falhas.

### Lighthouse de novo

Lighthouse 12.8.2, mediana de 3 execuções válidas. Uma execução desktop falhou com `NO_NAVSTART` e foi descartada.

| Métrica | Celular | Desktop |
|---|---|---|
| Desempenho | 99 | 100 |
| Acessibilidade | 100 | 100 |
| Boas práticas | 100 | 100 |
| FCP | 1390 ms | 373 ms |
| LCP | 1938 ms | 436 ms |
| TBT | 48 ms | 0 ms |
| CLS | 0,016 | 0,006 |
| Peso transferido | 219 KiB | 219 KiB |
| Pedidos | 47 | 47 |

O LCP de celular ficou em 1938 ms, ainda abaixo de 2 s. A fase 6 continua sem entrar.

### Leitor de tela

O roteiro continua exigindo VoiceOver no iPhone e TalkBack no Android, nos temas claro e escuro e com a fonte do sistema no máximo. Este ambiente não tem esses aparelhos, e o computador daqui também não tem NVDA nem VoiceOver. A tabela de `docs/roteiro-leitor-de-tela.md` segue vazia. Uma árvore de acessibilidade no Chromium não substitui o que o leitor falou.

A fase 5 segue aberta só por essa passagem. O estresse com lista longa e o Lighthouse do commit atual não mostraram a lentidão que abriria a fase 6.
