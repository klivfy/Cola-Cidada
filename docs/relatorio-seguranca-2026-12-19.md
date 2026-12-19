# Revisão de segurança e teste de estresse (2026-12-19)

Revisão do código inteiro (não só de um diff) e testes agressivos de fuzz e carga, todos em ambiente local: `wrangler dev` (o mesmo Worker de assets e o mesmo `_headers` de produção) em `127.0.0.1:8787`, `server.js` e Chromium via Playwright. Produção (`monitor-cidadao.com.br`) recebeu só checagens leves de cabeçalho com `curl`. Nenhuma API de terceiros (Câmara, Senado, Tesouro, PNCP) foi chamada nos testes: o navegador de teste bloqueia toda origem externa.

## Resumo

| Severidade | Achados | Corrigidos neste PR |
|---|---|---|
| Alta | 0 | — |
| Média | 1 | 1 |
| Baixa | 8 | 6 |
| Informativo | 9 | — |

A CSP (`script-src 'self'`, sem `unsafe-inline`) funcionou como esperado: em nenhum cenário um script injetado rodou. O fuzz registrou a violação `script-src-attr inline` e o `onerror` não executou. Os achados abaixo são falhas que a CSP contém, mas que não deveriam existir.

## Achados

### M1. Injeção de HTML pelo backup no card de quem acompanho (Média, corrigido)

- **Onde:** `src/views/politicos.js`, card da lista de acompanhamento (Resumo e Quem acompanho).
- **Evidência:** backup com `id` = `x" data-pwn="1'><img src=/pwn.png ...>` gerou `<button data-details="camara-x" data-pwn="...">` e o campo `house` gerou um `<img>` real, que o navegador pediu ao servidor. O `onerror` foi barrado pela CSP.
- **Causa:** `data-details`, `data-dossier`, `data-share` e `data-remove` recebiam `${p.id}` sem `esc()`; o rótulo da casa (`house`, `city`, `uf`) entrava cru no chip.
- **Impacto:** um arquivo de backup compartilhado (engenharia social) pode pôr conteúdo e links falsos dentro do app. Sem execução de script por causa da CSP.
- **Correção:** `esc()` nos quatro atributos e no rótulo. Teste e2e `tests/e2e/seguranca.spec.mjs` (falha sem a correção, passa com ela).

### B1. Rotas com nomes do protótipo travam a tela (Baixa, corrigido)

- **Evidência:** `#/__proto__`, `#/constructor`, `#/toString`, `#/hasOwnProperty` e `#/valueOf` deixavam a página parada em "Carregando…" com erros `m.render is not a function` e `Cannot convert undefined or null to object`.
- **Causa:** `routes[k]` em `src/main.js` achava propriedades herdadas de `Object.prototype`.
- **Impacto:** um link compartilhado quebra o app para quem abre (até trocar de aba).
- **Correção:** `Object.hasOwn(routes, k)`. Teste e2e cobre as quatro rotas.

### B2. Service worker guardava o `index.html` como foto, JSON ou módulo (Baixa, corrigido)

- **Evidência:** o Worker usa `not_found_handling: single-page-application` e responde **200 com o index.html** para qualquer caminho inexistente, com qualquer `Sec-Fetch-Mode`. Com 900 pedidos simultâneos, o cache de fotos terminou com 300 entradas que eram HTML.
- **Impacto:** offline, uma foto ou um JSON que falhou volta como página HTML; o cache de fotos enche de lixo e expulsa fotos reais.
- **Correção:** `sw.js` só guarda HTML para navegação ou para `/`, e o cache de fotos só aceita `image/*`. `CACHE_NAME` sobe para `v73` e o de fotos para `v69` (descarta o lixo já gravado). Depois da correção: 0 entradas HTML com o mesmo estresse. Teste em `tests/unit/sw-cache.test.mjs`.

### B3. Backup aceitava chaves soltas e tipos errados (Baixa, corrigido)

- **Evidência:** `{"politicians":[],"onboardingDone":"<svg>","auditCount":"x","foo":{"bar":1}}` era aceito e gravado no `localStorage` como veio.
- **Correção:** `normalize` em `src/store.js` só guarda as chaves que o app conhece; `onboardingDone` precisa ser booleano e `auditCount` inteiro não negativo. No dado já gravado no aparelho, o valor inválido volta ao padrão em vez de apagar tudo. `__proto__`/`constructor` no JSON não poluem protótipo (verificado).

### B4. Códigos da Câmara e do Senado sem validação entravam no caminho das APIs (Baixa, corrigido)

- **Evidência:** com `senadoId` hostil no backup, abrir a ficha montava `https://legis.senado.leg.br/.../senador/<payload>/comissoes.json`.
- **Correção:** `camaraId` e `senadoId` só aceitam dígitos na importação (no dado do aparelho, o campo inválido é removido).

### B5. UF sem validação no carregamento de vereadores das cidades-polo (Baixa, corrigido)

- `poloCouncilors` em `src/api.js` montava `/src/data/cidades/${uf}.json` sem checar a UF, ao contrário das funções vizinhas. Agora exige duas letras.

### B6. Servidor local cai com uma URL malformada (Baixa, corrigido)

- **Evidência:** `curl --path-as-is http://127.0.0.1:5199/%E0%A4%A` derrubava o `server.js` (`URIError` sem tratamento). Só afeta desenvolvimento e a suíte e2e, que usa esse servidor.
- **Correção:** responde 400.

### B7. Dependências do app Expo com alertas do npm audit (Baixa, não corrigido)

- `npm audit --omit=dev` em `expo-app/`: 24 alertas (1 crítico em `cross-spawn`, altos em `@expo/cli`, `expo-router`, `node-forge`, `ws`, `zod`, `query-string`, `decode-uri-component`). Quase todos vêm de ferramentas de build e do servidor de desenvolvimento, não do código que roda no aparelho.
- **Correção sugerida:** subir o SDK do Expo (os PRs do Dependabot #91 a #96 já propõem). Muda versão maior de React Native e do Expo Router: precisa de teste no aparelho, por isso ficou fora deste PR.
- A raiz do projeto web: `npm audit` sem alertas.

### B8. Backup no app Expo aceita links `http:` (Baixa, não corrigido)

- `expo-app/src/lib/backup.ts` aceita `http:` e `https:`; a web aceita só `https:`. O link é aberto no navegador do sistema, então não executa nada no app, mas o formato deveria ser o mesmo. Fica para um PR do app (o `expo-app/AGENTS.md` pede cuidado com a versão do SDK).

## Informativo (sem mudança)

1. **postMessage do anúncio:** o iframe envia só `monitor-cidadao:ad-filled|unfilled` com destino `'*'` (necessário: o iframe tem origem opaca). Nenhum dado sai. O app confere `e.source === frame.contentWindow` e compara a string exata. Adequado.
2. **Iframe do anúncio:** `sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"` sem `allow-same-origin`: o script do Google não alcança o `localStorage` do app. `/anuncio` tem CSP própria e `X-Frame-Options: SAMEORIGIN`; o resto do site tem `DENY` e `frame-ancestors 'none'`.
3. **Redirecionamentos:** `//evil.example/`, `/%2F%2Fevil.example`, `/\evil.example` e `Host:` forjado viram 307 para o próprio host. Nenhum redirecionamento aberto.
4. **Arquivos internos:** `/.git/config`, `/wrangler.jsonc`, `/package.json`, `/_headers` devolvem o index.html (o `dist/` só tem a lista de inclusão). Nada vaza.
5. **GitHub Actions:** todas as actions fixadas por SHA; `permissions` mínimas por fluxo (`contents: write` e `pull-requests: write` só no de atualização de dados, que abre PR). Os secrets do Cloudflare só existem no `deploy.yml`, que roda depois do CI verde da `main` (`workflow_run` filtrado por `branches: [main]`), sem código de fork.
6. **Backup cifrado:** AES-GCM 256 com PBKDF2-SHA-256 a 310 mil iterações. A recomendação atual da OWASP é 600 mil. Subir exige ler `iterations` do arquivo (hoje o valor é fixo no código), para continuar abrindo backups antigos. Sugestão para um próximo passo.
7. **HSTS** sem `preload`. Opcional: só faz sentido depois de confirmar todos os subdomínios em HTTPS.
8. **`workers_dev: true` e `preview_urls: true`** em `wrangler.jsonc` publicam o mesmo conteúdo também em `*.workers.dev`, com os mesmos cabeçalhos. Desligar `workers_dev` reduz superfície, mas muda a infraestrutura de publicação: decisão do dono.
9. **Produção (curl, só cabeçalhos):** CSP, `X-Frame-Options`, HSTS, COOP e `Permissions-Policy` corretos em `/`, `/sw.js` e `/src/anuncio.js`; `/anuncio` com CSP própria e `SAMEORIGIN`; `version.json` aponta para o commit `fe39185` (main).

## Teste de estresse e fuzz (local)

| Teste | Resultado |
|---|---|
| 3.000 caminhos malformados (`%`, `..`, `%00`, CRLF, unicode, 2 KB) no Worker local | 1.285× 200, 1.715× 307; 0 erro 5xx, 0 redirecionamento externo, 0 `Set-Cookie` |
| Métodos POST, PUT, DELETE, OPTIONS, TRACE | 405 |
| URL de 20 KB | 200 (index.html) |
| Carga no Worker local, 50 conexões por 15 s | `/`: ~930 req/s, p99 130 ms; `emendas.json` (588 KB): ~590 req/s, p99 155 ms; 0 erros |
| Carga no Worker local, 200 conexões | o simulador local (`wrangler dev`) caiu; é limite da ferramenta de desenvolvimento, não da borda do Cloudflare. Não repetido contra produção, de propósito |
| `server.js` com `%E0%A4%A` | caía (B6); corrigido |
| Fuzz de backup: payload em todos os campos de 6 perfis, alertas, guardados, consultas e domicílio, em todas as rotas, com cliques em abas, `details` e fichas | antes: B1, B4 e M1; depois: nenhum elemento injetado, nenhum pedido ao recurso injetado |
| 17 casos hostis de importação (5 MB+1, 100 mil colchetes, `__proto__`, `javascript:`, `data:`, `//host`, 5.001 itens etc.) | todos recusados, cada um em até 16 ms; sem poluição de protótipo |
| Backup de 4,5 MB com 5.000 acompanhados | importa em 32 ms; a lista renderiza 5.000 cards em ~6,8 s |
| 317 hashes (aleatórios, 1 MB, `%` repetido, nomes do protótipo) + 500 trocas de rota seguidas | só os nomes do protótipo quebravam (B1); corrigido |
| Busca e filtros com 200 mil caracteres, regex patológica, `\0`, HTML | nenhum erro; o pior preenchimento travou o campo ~5 s (custo só de quem digita) |
| Service worker com 900 pedidos simultâneos (300 fotos inexistentes, 300 JSON inexistentes, 300 variantes de query) | 0 falhas; cache do app respeitou o limite (shell + 120); antes: 300 HTML no cache de fotos (B2); depois: 0 |

## Como reproduzir

1. `npm ci && npm run build:public && npx wrangler@4.176.0 dev --ip 127.0.0.1 --port 8787`.
2. Os scripts de fuzz usados (Playwright com `executablePath: '/opt/pw-browsers/chromium'` e bloqueio de toda origem externa) seguem a mesma ideia de `tests/e2e/seguranca.spec.mjs`: gravar um estado hostil no `localStorage`, abrir cada rota e procurar `[data-pwn]` e pedidos a `/pwn*.png`.
3. Carga: `npx autocannon -c 50 -d 15 http://127.0.0.1:8787/`. Não rode carga contra produção nem contra as APIs públicas.
