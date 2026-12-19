# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Projeto

Monitor Cidadão: PWA de transparência pública (votações, presença, gastos de agentes públicos). Idioma de código, copy e docs: português do Brasil. Não há bundler nem framework: `index.html` + módulos ES nativos em `src/`, CSS próprio (`src/styles.css`, `src/utilities.css`). Existe um app Expo irmão em `expo-app/` (tem `AGENTS.md` próprio: leia antes de mexer; Expo muda a cada SDK).

`PRODUCT.md` (princípios, anti-promessas) e `DESIGN.md` (tokens, direção "Placa de Transparência": primary `#0a4560`, Public Sans + Archivo, âmbar só em alerta) são a fonte de verdade de produto e design. O README detalha fontes de dados e scripts de geração.

## Comandos

```bash
npm run dev                     # node server.js, http://localhost:5173 (sem dependências)
npm run test:unit               # node --test "tests/unit/*.test.mjs"
node --test tests/unit/votes.test.mjs   # um arquivo unitário
npm run test:e2e                # Playwright (projetos "desktop" e "celular"), sobe server.js na porta 4173
npx playwright test tests/e2e/a11y.spec.mjs --project=desktop -g "light"   # um teste/projeto
npm run build:public            # gera dist/ (pacote publicado)
npm run deploy                  # npx wrangler@4.176.0 deploy (4.154 recusa a compat date)
node scripts/validate-data.mjs --prev-ref=HEAD   # valida JSONs gerados
node scripts/verify-public.mjs  # confere o que produção serve (ver docs/publicacao.md)
```

- Sandbox com Chromium pré-instalado: `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium`.
- Testes e2e bloqueiam as APIs públicas (rodam offline) e usam `serviceWorkers: 'block'`.
- Expo: `cd expo-app && node scripts/sync-data.mjs` antes de `npm test` (jest) copia `src/data` para o app. Lint: `npx expo lint`; tipos: `npx tsc --noEmit`.
- Dentro do sandbox, checar produção com `curl` (o `fetch` do Node ignora o proxy).

## Arquitetura (o que exige ler vários arquivos)

- **Roteamento e shell:** `src/main.js` monta o app (rail/header/nav inferior, rotas por hash `#/painel`, `#/poderes`, etc.) e carrega `src/views/*` sob demanda; `src/dynamic.js` centraliza os imports dinâmicos. `src/ui.js` tem diálogos (foco preso, `inert`, folha inferior arrastável via `src/motion.js`), tabs WAI-ARIA e snackbar.
- **Estado local-first:** `src/store.js` guarda tudo em `localStorage` (acompanhados, tema, domicílio, histórico). Nada é enviado a servidores; exportar/restaurar/apagar são reais. Mudanças de formato exigem migração e entram no backup do Perfil.
- **Dados ao vivo vs. estáticos:** ao vivo no navegador via `src/api.js`, `src/votes.js`, `src/plenary.js`, `src/contas.js` (Câmara, Senado, Siconfi, PNCP). Estáticos em `src/data/*.json` gerados por `scripts/build-*.mjs` a partir de TSE, IBGE, Siconfi, CGU; `src/directory.js` normaliza todos para o mesmo formato de pessoa. Dados particionados por UF são carregados sob demanda.
- **Atualização de dados:** `.github/workflows/atualizar-dados.yml` (dias 1 e 15) roda os scripts, valida contra a versão anterior (`validate-data.mjs`) e abre PR; PR do `GITHUB_TOKEN` não dispara CI, então o fluxo chama `ci.yml` por `workflow_dispatch`. Detalhes em `docs/atualizacao-dados.md`.
- **Publicação:** `scripts/build-public.mjs` copia só uma lista de inclusão para `dist/` (arquivo inesperado em `src/`, `fonts/`, `fotos/` etc. falha o build) e aplica a marca de `src/brand.js` ao HTML. `wrangler.jsonc` publica `dist/` no Worker `monitor-cidadao`. `deploy.yml` publica só depois do CI verde da `main` e `verify-public.mjs` compara `version.json` com o commit.
- **CSP rígida em `_headers`:** `script-src 'self'`, `style-src 'self'` (sem inline), imagens só do app e de camara/senado, `connect-src` com lista fechada. Nova fonte de dados ou imagem exige atualizar `_headers` (há `scripts/csp-from-headers.mjs`) e os testes.
- **Service worker:** `sw.js` tem `CACHE_NAME` versionado e lista `APP_SHELL`; ao mudar o shell, suba a versão do cache. Arquivo novo carregado no primeiro render deve entrar na lista.

## Regras de produto que os testes impõem

- Sem dados fictícios; o que não tem fonte implementada não aparece. Erro de fonte não pode parecer "vazio".
- Copy honesta: sem "auditoria", "fiscalização" ou selos que sugiram órgão oficial; estimativas são rotuladas (`tests/unit/integrity-copy.test.mjs`).
- Opinião política é dado sensível (LGPD): acompanhar é opcional, sem pergunta de voto, sem cadastro.
- Acessibilidade: meta WCAG 2.2 AA; `tests/e2e/a11y.spec.mjs` roda axe em todas as rotas nos temas claro e escuro. Alvos de toque de 44px, `prefers-reduced-motion`, `prefers-contrast`, `prefers-reduced-transparency` são respeitados.

## Git e PR

- O repositório é público: corpo de PR sem nome interno do projeto.
- Desenvolva na branch designada pela sessão; um PR por passo.
