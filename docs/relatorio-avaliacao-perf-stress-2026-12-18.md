# Avaliação estrutural — lentidão e travamentos sob estresse

**Data:** 18/12/2026 (America/Sao_Paulo) · **Base:** `main` após merge #58 (`5243116`)  
**Motivo:** testes de estresse com lentidão e travamentos generalizados  
**Escopo:** PWA web canônica (`monitor-cidadao.com.br`); Expo só onde compartilha o mesmo anti-padrão  
**Método:** inventário de carga inicial, fan-out de rede, remounts, parse JSON e custo de DOM — com caminhos de código. Sem inventar métricas de Lighthouse não medidas nesta sessão.

Relacionado: `docs/relatorio-avaliacao-estrutura-2026-12-15.md` (estrutura geral) · branch legado `cursor/web-perf-code-split-f567` (code-splitting ainda não em `main`).

---

## 1. Veredito

Os travamentos generalizados sob estresse **não vêm de um único bug**, e sim de três mecanismos que se somam:

1. **Tempestades de API** (Câmara/Senado/plenário) que **não são abortadas** ao trocar de tela.  
2. **Remount completo** de telas pesadas (Comparador, Resumo, Meus políticos) quando o `store` muda — em especial após `refreshFollowed()` no boot.  
3. **Shell gordo no primeiro paint + SW** (~1 MiB precache, grafo estático que já puxa ficha/dossiê/share/plenário via Painel → `politicos.js`).

Em aparelho fraco ou com rede lenta, navegar rápido Comparador ↔ Alertas ↔ ficha empilha dezenas de requests e reconstrói HTML enquanto a main thread ainda parseia JSON grande (`emendas.json` ~588 KB, `ceaps.json` ~311 KB).

---

## 2. Mapa do que se acumula

```
boot
  → render Painel (grafo já inclui politicos/plenary/share/dossier)
  → refreshFollowed (allDeputies ≤6 páginas + senadores + executivo + UFs)
       → store.set → remount de telas sem onStore

nav Comparador
  → recentNominalVotings (até 6×100) + ~18 votesOf (conc. 3)
  → Senado 180 dias + Promise.all(senatorVotes)

nav Alertas “Verificar”
  → clearLiveCache + mesma carga de votações + N×(despesas+projetos)

abrir ficha dep. federal
  → plenaryDataset ≈ 55 requests (conc. 5)
  → parse emendas.json ~588 KB na main thread

store mid-flight
  → remount Comparador/Resumo → segunda tempestade em paralelo
```

TTL de memória: **5 min** (`src/api.js`). `AbortController` hoje = **só timeout de 15 s**, não cancelamento por navegação.

---

## 3. Achados priorizados

Legenda: **Tam.** P/M/G · **Pri.** P0 = congela UI sob estresse · P1 = degrada rotina · P2 = jank pontual.

### P0 — causas estruturais de travamento

| # | Achado | Mecanismo | Evidência | Fix rápido | Fix profundo |
| --- | --- | --- | --- | --- | --- |
| S01 | Requests vivos sem abort por rota | Trocar de tela não cancela Comparador/Alertas/ficha; navegações empilham | `api.js` (timeout 15s); `comparador.js` enter; `alertas.js` “Verificar”; `plenary.js` dataset | `AbortSignal` por `render()` / hashchange; abortar job anterior | Store único de dataset Congresso (votings + mapa de votos) com TTL |
| S02 | `store.set` remonta telas pesadas | Só Painel/Alertas/Perfil têm `onStore`; Comparador/Resumo/Meus políticos reexecutam `render()` | `main.js` 324–338; `refresh.js` no boot; `refreshFollowed` → `store.set` | `onStore` no-op/incremental nessas views; ignorar mudança só de `refreshedAt` | Separar metadados de roster de dados de tela; debounce persist |
| S03 | First paint + SW inchados | Painel importa `openPoliticianDetails` → puxa dossier/share/plenary/analysis; SW `addAll` ~49 URLs incl. ceaps/poderes/todas as views | `painel.js` import; `sw.js` 2–53 (~1,07 MiB shell) | Dynamic import da ficha; enxugar `APP_SHELL` ao shell real | Bundle + code-split por rota (base em `cursor/web-perf-code-split-f567`) |
| S04 | SW guarda respostas Congresso sem TTL | Network-first + `cache.put` eterno no mesmo cache do app | `sw.js` 78–91 | Cache separado com quota/idade; ou não cachear lista de votos | Estratégia stale-while-revalidate com eviction |

### P1 — degradação sob carga

| # | Achado | Mecanismo | Evidência | Fix rápido | Fix profundo |
| --- | --- | --- | --- | --- | --- |
| S05 | Parse síncrono de JSON grande | `emendas.json` / `ceaps.json` na main thread ao abrir perfil/Alertas | `api.js` `staticJson`; `politicos.js` emendas; tamanho ~588 KB / ~311 KB | Emendas só na aba Emendas; idle/worker parse | Shard por autor; IndexedDB |
| S06 | Comparador O(D×V) + DOM enorme | `votes.find` por deputado; details abre ~500 `<li>` + tabela partidária | `votes.js` loadComparison; `comparador.js` `allVotesBody` | Indexar votos por `camaraId`; virtualizar lista | Matriz colunar; windowed render |
| S07 | Plenário = ~55 requests por ficha | 15 attendees + ~20 votos + ~20 orientações @ conc. 5 | `plenary.js`; wire em `politicos.js` | Adiar até aba Plenário; AbortSignal | Dataset compartilhado com Comparador |
| S08 | Alertas reescreve stream + `localStorage` a cada mark-read | `JSON.stringify` do estado inteiro; `onStore` reconstrói HTML | `store.js`; `alertas.js` | Batch mark-read; patch DOM; debounce persist | Chaves separadas (prefs / politicians / alerts) |
| S09 | Painel pagina (24) mas roster federal inteiro em RAM | Câmara/Senado baixam lista completa; cada filtro refaz `innerHTML` da página | `directory.js` → `allDeputies`/`allSenators`; `painel.js` PAGE=24 | Memoizar filtro; não refetch em busca pura | Virtual list / índice local |
| S10 | Prefetch idle de **todas** as rotas | Após 1ª pintura, aquece Comparador/Alertas/… de uma vez | `main.js` 415–417 | Prefetch só da próxima rota provável | Prefetch sob hover/intent |

### P2 — jank pontual

| # | Achado | Mecanismo | Evidência | Fix |
| --- | --- | --- | --- | --- |
| S11 | View Transitions + scroll restore 1,5 s | Snapshot de camadas + `ResizeObserver` forçando scroll | `main.js` 355–402; CSS nav | Desligar VT em hardware fraco / com fetch ativo |
| S12 | Share canvas 1080² síncrono | `toDataURL` na main thread | `share.js` | OffscreenCanvas / Worker |
| S13 | Dossiê = fan-out + SHA-256 do HTML | Paralelo profile/expenses/propositions/plenary | `dossier.js` | Adiar plenário; hash só do payload |

---

## 4. Tamanhos que importam (repo atual)

| Ativo | Ordem de grandeza |
| --- | --- |
| `emendas.json` | ~588 KB |
| `ceaps.json` | ~311 KB |
| `poderes.json` | ~93 KB |
| `styles.css` | ~80 KB |
| `politicos.js` | ~42 KB (maior view) |
| Assembleias `states/*.json` (soma) | ~690 KB |
| Fotos TSE | ~16 MB (lazy por URL; não no SW shell) |
| SW `APP_SHELL` | 49 URLs · ~1 MiB |

O app é **ESM sem bundle** no deploy Worker (`index.html` → `/src/main.js`). `esbuild` existe só em `build:public`.

---

## 5. Por que parece “travamento generalizado”

Sob estresse o usuário não vê “Comparador lento” isolado: a main thread e a fila de rede são **globais**. Uma ficha com plenário + um Comparador ainda vivo + um `refreshFollowed` que remonta a tela = UI que não responde a toques (INP ruim), scroll que “gruda” (ResizeObserver + VT) e sensação de app congelado em **qualquer** rota.

Isso casa com o relato: lentidão e travamentos **generalizados**, não um único botão.

---

## 6. Ordem de remediação recomendada

1. **S01 + S02** — abort por navegação + não remountar Comparador/Resumo no refresh de roster. Maior ganho sob estresse com mudança pequena.  
2. **S03** — quebrar import estático Painel → ficha; enxugar SW (retomar/adaptar `cursor/web-perf-code-split-f567`).  
3. **S05 + S07** — emendas/ceaps e plenário sob demanda (aba).  
4. **S06 + S08** — índice de votos + persistência menos agressiva.  
5. **S04 / S11–S13** — higiene de cache SW e jank pontual.

Cada passo deve ter teste e2e de navegação rápida (Comparador → Painel → ficha → Escape) sem vazamento de requests (assert em `page.on('request')` ou contador de `pending` em `api.js` em modo teste).

---

## 7. O que esta avaliação não cobre

- Trace de Performance / Lighthouse em device real (Cloudflare challenge bloqueia curl de JSON em produção; DevTools MCP não estava disponível nesta sessão).  
- Profiling de memória heap (fotos TSE em lista longa).  
- Expo em device físico (mesmos fan-outs de votos/alertas, sem SW).

**Próximo passo operacional sugerido:** implementar S01+S02 numa PR enxuta; medir requests em voo antes/depois no Playwright; só então code-split (S03).

---

## 8. Checklist de aceite pós-fix

- [ ] Trocar de rota cancela jobs Câmara/Senado/plenário da rota anterior.  
- [ ] `refreshFollowed` não remonta Comparador/Resumo se só metadados mudaram.  
- [ ] First paint do Painel não baixa `dossier.js` / `share.js` / `emendas.json`.  
- [ ] SW shell &lt; ~400 KB de JSON crítico; ceaps/poderes sob demanda.  
- [ ] Estresse manual: 30 s alternando Comparador ↔ Alertas ↔ 5 fichas — UI permanece responsiva (toque &lt; ~200 ms percebido).
