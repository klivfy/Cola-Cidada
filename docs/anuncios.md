# Anúncios (Google AdSense)

Configurado: editor `ca-pub-8952189998878016`, bloco `5886664067` (`src/brand.js`). Para desligar, esvazie `ADSENSE_SLOTS.rodape`: sem ID de bloco válido não há interface nem pedido ao Google. O ID do editor (`ca-pub-8952189998878016`) já está em `src/brand.js`, em `ads.txt` e na meta `google-adsense-account` do `index.html`, que verifica o site no AdSense sem carregar script.

## Como o app protege o leitor

- **Consentimento antes do script.** O bloco "Publicidade" (fora de `<main>`, depois do conteúdo) pergunta antes. Só com "Permitir anúncios" o `adsbygoogle.js` é inserido. "Agora não" não pede nada ao Google. A escolha fica em `localStorage` (`monitor-cidadao:ads-consent`), pode ser trocada no Perfil e é apagada por "Apagar dados locais". Cookies que o Google já gravou só saem pelo navegador, e o Perfil avisa disso.
- **Sempre não personalizados** (`requestNonPersonalizedAds = 1`). O app não envia ao Google o que o cidadão acompanha ou consulta.
- **Altura reservada** (`.ad-slot`, 15 rem) para não causar deslocamento de layout, rótulo "Publicidade" e margem grande para não parecer dado.
- **Service worker** só guarda arquivos do próprio site; anúncios não entram no cache.

## Ativar (passo a passo)

1. No AdSense, adicione `monitor-cidadao.com.br` e crie um bloco de anúncio responsivo. Anote o `ca-pub-…` (16 dígitos) e o ID do bloco (só dígitos).
2. Em `src/brand.js`, preencha `ADSENSE_CLIENT` e `ADSENSE_SLOTS.rodape`.
3. Em `ads.txt`, cole a linha do AdSense: `google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0`. O teste `tests/unit/ads.test.mjs` falha se o ID estiver preenchido e `ads.txt` não bater.
4. Publique e confira em `https://monitor-cidadao.com.br/ads.txt`. No AdSense, em Sites, o status do `ads.txt` leva horas a dias para ficar "Autorizado".
5. Abra a URL de pré-visualização `workers.dev` (ou o domínio), clique em "Permitir anúncios" e olhe o console por `Refused to ...` (violações de CSP). Se aparecer um host novo do Google, acrescente-o à diretiva certa em `_headers` (e só a ela). Não use `unsafe-inline` nem `unsafe-eval`.

## Painel do AdSense (não dá para fazer no repositório)

- **Privacidade e mensagens**: o app já pede consentimento, mas ative também a mensagem de consentimento do Google (LGPD) para o tráfego que chegar com cookies.
- **Controles de bloqueio → Categorias gerais**: bloqueie *Política* (e "Notícias" se quiser), *Religião*, *Saúde*, *Jogos de azar*, *Bebidas alcoólicas*, *Encontros* e demais sensíveis. Em *Anunciantes*, bloqueie partidos, candidatos e campanhas conhecidos. Anúncio político num monitor de mandatos derruba a confiança no site.
- **Anúncios automáticos**: mantenha desligados. Só existe o bloco manual do rodapé; automáticos poderiam aparecer ao lado de votos e valores.
- **Páginas com pouco conteúdo / política de AdSense**: o app é uma SPA; o Google avalia a página inicial. Confirme a aprovação do site antes de esperar anúncios.

## Limites conhecidos

- **CSP por lista de hosts, não por nonce.** O Worker só serve arquivos estáticos (`_headers`), então não gera nonce por resposta. A CSP libera hosts específicos do Google em `script-src`, `frame-src`, `img-src` e `connect-src`, sem `unsafe-inline`/`unsafe-eval`. O modelo `nonce` + `strict-dynamic` exigiria um script de Worker que reescreve o HTML, e o service worker guarda esse HTML; fica como passo futuro. A lista de hosts do Google muda com o tempo: valide no passo 5 acima.
- **App Expo**: AdSense não roda no app nativo (seria AdMob com `react-native-google-mobile-ads`); fora deste escopo.
