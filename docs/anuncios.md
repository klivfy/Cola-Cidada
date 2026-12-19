# Anúncios (Google AdSense)

Configurado: editor `ca-pub-8952189998878016`, bloco `5886664067` (`src/brand.js`). Para desligar, esvazie `ADSENSE_SLOTS.rodape`: sem ID de bloco válido não há interface nem pedido ao Google. O ID do editor (`ca-pub-8952189998878016`) já está em `src/brand.js`, em `ads.txt` e na meta `google-adsense-account` do `index.html`, que verifica o site no AdSense sem carregar script.

## Como o app protege o leitor

- **Consentimento antes do script.** O bloco "Publicidade" (fora de `<main>`, depois do conteúdo) pergunta antes. Só com "Permitir anúncios" o app abre `/anuncio` num iframe com `sandbox` (sem `allow-same-origin`). O `adsbygoogle.js` roda só nessa página. "Agora não" não pede nada ao Google. A escolha fica em `localStorage` (`monitor-cidadao:ads-consent`), pode ser trocada no Perfil e é apagada por "Apagar dados locais". Cookies que o Google já gravou só saem pelo navegador, e o Perfil avisa disso.
- **A CSP do app não inclui o Google.** Os hosts de anúncio ficam só na CSP de `/anuncio` e `/anuncio.html`. Assim um script de anúncio não lê a lista de acompanhamento.
- **Sempre não personalizados** (`requestNonPersonalizedAds = 1`). O app não envia ao Google o que o cidadão acompanha ou consulta.
- **Altura reservada** (`.ad-slot`, 15 rem) para não causar deslocamento de layout, rótulo "Publicidade" e margem grande para não parecer dado.
- **Sem caixa vazia.** O iframe avisa o app (`postMessage`, sem dados) se o Google preencheu o bloco. Sem anúncio (site ainda não aprovado, sem demanda, bloqueador) ou sem aviso em 10 s, o bloco "Publicidade" some.
- **Service worker** só guarda arquivos do próprio site; anúncios não entram no cache.

## Ativar (passo a passo)

1. No AdSense, adicione `monitor-cidadao.com.br` e crie um bloco de anúncio responsivo. Anote o `ca-pub-…` (16 dígitos) e o ID do bloco (só dígitos).
2. Em `src/brand.js`, preencha `ADSENSE_CLIENT` e `ADSENSE_SLOTS.rodape`.
3. Em `ads.txt`, cole a linha do AdSense: `google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0`. O teste `tests/unit/ads.test.mjs` falha se o ID estiver preenchido e `ads.txt` não bater.
4. Publique e confira em `https://monitor-cidadao.com.br/ads.txt`. No AdSense, em Sites, o status do `ads.txt` leva horas a dias para ficar "Autorizado".
5. Abra a URL de pré-visualização `workers.dev` (ou o domínio), clique em "Permitir anúncios" e olhe o console por `Refused to ...` (violações de CSP). Se aparecer um host novo do Google, acrescente-o à CSP de `/anuncio` e `/anuncio.html` em `_headers` (e só a ela). A CSP do bloco `/*` continua sem hosts do Google. Não use `unsafe-inline` nem `unsafe-eval`.

## Painel do AdSense (não dá para fazer no repositório)

- **Privacidade e mensagens**: o app já pede consentimento, mas ative também a mensagem de consentimento do Google (LGPD) para o tráfego que chegar com cookies.
- **Controles de bloqueio → Categorias gerais**: bloqueie *Política* (e "Notícias" se quiser), *Religião*, *Saúde*, *Jogos de azar*, *Bebidas alcoólicas*, *Encontros* e demais sensíveis. Em *Anunciantes*, bloqueie partidos, candidatos e campanhas conhecidos. Anúncio político num monitor de mandatos derruba a confiança no site.
- **Anúncios automáticos**: mantenha desligados. Só existe o bloco manual do rodapé; automáticos poderiam aparecer ao lado de votos e valores.
- **Páginas com pouco conteúdo / política de AdSense**: o app é uma SPA; o Google avalia a página inicial. Confirme a aprovação do site antes de esperar anúncios.

## Limites conhecidos

- **`/anuncio.html` redireciona (307) para `/anuncio` no Cloudflare.** `_headers` precisa da CSP nas duas rotas, senão o iframe herda `X-Frame-Options: DENY` e aparece como página quebrada. O app usa `/anuncio` direto.

- **CSP por lista de hosts, não por nonce.** O Worker só serve arquivos estáticos (`_headers`). A página do anúncio libera hosts do Google; o app principal não. Sem `unsafe-inline`/`unsafe-eval`. O iframe usa `sandbox` sem `allow-same-origin`. Alguns bloqueadores ou o próprio AdSense podem não preencher o bloco nesse modo; o restante do app segue funcionando. A lista de hosts do Google muda com o tempo: valide no passo 5 acima.
- **App Expo**: AdSense não roda no app nativo (seria AdMob com `react-native-google-mobile-ads`); fora deste escopo.
