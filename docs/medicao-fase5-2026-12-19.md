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
