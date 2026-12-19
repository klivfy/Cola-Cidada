# Publicação e reversão (Cloudflare Workers)

Produção: https://monitor-cidadao.com.br. Worker: `monitor-cidadao`.

## Como publicar

Quando o CI da `main` termina verde, `.github/workflows/deploy.yml` publica: confere de novo os testes unitários, roda `wrangler deploy` (que executa `npm run build:public` e publica só `dist/`) e `scripts/verify-public.mjs`. Um CI vermelho, inclusive o job de navegador, não publica. O fluxo também pode ser disparado à mão (Actions → Publicar → Run workflow); nesse caso o navegador roda de novo antes do deploy.

O fluxo verifica primeiro a URL `workers.dev` do Worker (bloqueante) e depois o domínio próprio (apenas aviso): a Cloudflare pode responder 403 a IPs de datacenter do GitHub no domínio da zona. Para tornar o domínio bloqueante, crie uma regra de WAF que pule o desafio para o runner.

A verificação falha se a URL pública não servir o commit esperado (`/version.json`), se a CSP diferir de `_headers`, se faltar `nosniff`/`Referrer-Policy`, ou se `/sw.js` e `/manifest.webmanifest` estiverem com cabeçalhos errados.

Manual, a partir de um clone limpo com credenciais:

```bash
npm ci && npm run deploy
node scripts/verify-public.mjs https://monitor-cidadao.com.br "$(git rev-parse HEAD)"
```

## Credencial (erro Cloudflare `9109`)

`9109` = o token da API só aceita pedidos de certos IPs ("Client IP Address Filtering"). Os runners do GitHub Actions mudam de IP a cada execução, então o filtro bloqueia o deploy.

Solução, no painel Cloudflare → My Profile → API Tokens:

1. Criar um token novo (modelo "Edit Cloudflare Workers") **sem** filtro de IP, restrito à conta e à zona `monitor-cidadao.com.br`.
2. Guardar em GitHub → Settings → Secrets and variables → Actions: `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID`.
3. Revogar o token antigo.

O Wrangler fixado (`4.176.0`) precisa aceitar a `compatibility_date` de `wrangler.jsonc`; versões antigas (ex.: 4.154.0) recusam datas mais novas que o runtime embutido.

## Reversão

```bash
npx wrangler@4.176.0 deployments list      # a mensagem de cada versão é o commit publicado
npx wrangler@4.176.0 rollback <VERSION_ID> --message "reverte para <commit>"
node scripts/verify-public.mjs https://monitor-cidadao.com.br <commit>
```

Alternativa: reverter o commit em `main` e deixar o fluxo publicar de novo. Usuários com a PWA instalada recebem a versão anterior quando o service worker (`sw.js`, sem cache) for atualizado.

Anúncios (AdSense): desligados por padrão; ativação e limites em `docs/anuncios.md`.
