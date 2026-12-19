# Política de Cookies do Monitor Cidadão

> Texto-fonte da página `#/cookies` do app (`src/views/cookies.js`). Se mudar um, mude o outro: `tests/unit/cookies-policy.test.mjs` confere os pontos que não podem divergir.
> **Rascunho técnico: precisa de revisão jurídica antes de ser tratado como definitivo.**

## 1. Introdução e data de atualização

**Última atualização: 19 de dezembro de 2026.**

Esta política explica, em linguagem simples, o que o Monitor Cidadão (https://monitor-cidadao.com.br/) guarda no seu aparelho, para que serve e como você controla. Ela complementa a seção **Privacidade e LGPD** do Perfil do app e segue a Lei Geral de Proteção de Dados (Lei 13.709/2018) e o Guia Orientativo de Cookies da ANPD.

Resumo:

- **O site não grava cookies próprios.**
- **Não usamos ferramentas de medição de audiência, pixels de rede social, vídeos incorporados nem mapas de terceiros.**
- O que o app guarda (sua lista de acompanhados, preferências) fica no **armazenamento local do navegador**, não em cookies, e **nunca é enviado a nós**.
- **Só existe cookie de terceiro se você clicar em "Permitir anúncios"**: aí o Google AdSense passa a carregar e pode gravar cookies. Sem esse clique, nenhum script do Google é carregado.

## 2. O que são cookies

**Cookies** são pequenos arquivos de texto que um site grava no seu navegador para lembrar algo: um idioma, um login, uma preferência. Quando o cookie vem do próprio site, ele é **de primeira parte**. Quando vem de outra empresa (por exemplo, de um serviço de anúncios), é **de terceiros**.

Existem tecnologias parecidas que não são cookies, mas também guardam informação no aparelho:

- **Armazenamento local (`localStorage`)**: espaço do navegador onde o app salva suas escolhas. Não é enviado automaticamente a servidores, ao contrário dos cookies.
- **Cache do service worker**: cópia dos arquivos públicos do app para que ele abra mais rápido e funcione sem internet.

Para ser transparente, esta política lista as três coisas.

## 3. Categorias utilizadas e base legal

| Categoria | Existe no site? | Finalidade | Base legal (LGPD) |
|---|---|---|---|
| **Estritamente necessários** | Não há cookies. Há armazenamento local e cache offline. | Fazer o app funcionar e lembrar suas escolhas neste aparelho. | **Legítimo interesse** (art. 7º, IX), por serem indispensáveis ao serviço que você pediu e não exporem seus dados. A lista de acompanhados só é gravada quando você escolhe acompanhar alguém. |
| **Desempenho e medição de audiência (analytics)** | **Não.** | Não medimos acessos nem comportamento. | Não se aplica. |
| **Funcionais** | Só o armazenamento local de preferências (tema, domicílio opcional). | Lembrar suas escolhas. | Legítimo interesse (preferências) e **consentimento** (art. 7º, I) para o que você informa por vontade própria, como domicílio. |
| **Publicidade** | **Só após o seu consentimento**: Google AdSense, anúncios **não personalizados**. | Exibir anúncios que ajudam a manter o app. | **Consentimento** (art. 7º, I), pedido por banner antes de qualquer script do Google. |

Opinião política é dado pessoal sensível. Por isso, **a lista de quem você acompanha nunca é compartilhada com anunciantes ou com o Google**, e os anúncios não usam o que você consulta no app.

## 4. Tabela de cookies e armazenamento

### Cookies

| Nome / Provedor | Finalidade | Categoria | Retenção |
|---|---|---|---|
| *Nenhum cookie próprio* (Monitor Cidadão) | O site não grava cookies. | n/a | n/a |
| Cookies do Google AdSense (domínios `google.com`, `doubleclick.net`, `googlesyndication.com`), por exemplo `__gads`, `__gpi`, `__eoi` **[confirmar em produção]** | Limitar a frequência de anúncios, medir e prevenir fraude e abuso. Com anúncios não personalizados, não formam perfil de interesses. | Publicidade, **só após consentimento** | Persistente. Prazos definidos pelo Google (em geral entre 6 e 13 meses) **[confirmar]** |

### Armazenamento local e cache (não são cookies)

| Nome / Provedor | Finalidade | Categoria | Retenção |
|---|---|---|---|
| `monitor-cidadao:v1` (Monitor Cidadão, `localStorage`) | Quem você acompanha, alertas, consultas salvas, tema, domicílio opcional e histórico. | Necessário / funcional | Persistente, até você apagar no Perfil ou limpar os dados do navegador. |
| `monitor-cidadao:visit` (Monitor Cidadão, `localStorage`) | Marco da última visita, para o resumo "Desde sua última visita". | Funcional | Persistente, até você apagar. |
| `monitor-cidadao:ads-consent` (Monitor Cidadão, `localStorage`) | Sua resposta ao pedido sobre anúncios (`granted` ou `denied`). Só existe se o bloco de anúncios estiver ativo. | Necessário (registro de consentimento) | Persistente, até você mudar a escolha ou apagar. |
| `monitor-cidadao-v*` e `monitor-cidadao-fotos-v*` (Monitor Cidadão, Cache Storage) | Cópia de arquivos públicos do app (telas, dados abertos, fotos) para uso offline. Sem dados pessoais. | Necessário | Persistente. A versão antiga é descartada quando o app atualiza. |

## 5. Cookies e conexões de terceiros

- **Google AdSense (Google LLC)**: carregado **somente depois de "Permitir anúncios"**, numa página isolada (`/anuncio.html`) dentro do bloco de publicidade. O Google recebe seu endereço IP, dados do navegador e da página, e pode gravar cookies. O app pede anúncios **não personalizados** e não envia o que você acompanha ou consulta. O anúncio roda em um quadro isolado (iframe com sandbox), que não consegue ler o armazenamento local do app. Veja a política do Google: https://policies.google.com/technologies/ads
- **Cloudflare (hospedagem e entrega do site)**: recebe seu IP para entregar as páginas e proteger contra abuso. Na última verificação (19/12/2026), as respostas do site não definiam cookies **[confirmar nas configurações da conta Cloudflare]**.
- **Fontes públicas oficiais**: para exibir votações, gastos e contratos, o seu navegador consulta direto Câmara dos Deputados, Senado Federal, Tesouro Nacional (Siconfi), PNCP, TSE e Portal da Transparência, e carrega fotos de camara.leg.br e senado.leg.br. Esses órgãos recebem seu IP como em qualquer acesso a seus sites. **O Monitor Cidadão não envia a eles quem você acompanha.** Não usamos cookies nessas consultas.

Fontes tipográficas e ícones são servidos pelo próprio site, sem pedido a terceiros.

## 6. Como gerenciar ou desativar

### No site

- **Banner de anúncios**: ao abrir o app, o bloco "Publicidade" oferece **Permitir anúncios** ou **Agora não**. "Agora não" tem o mesmo peso e **nada é carregado do Google**. O bloco não aparece no Perfil nem na própria política, que já têm a escolha e a explicação.
- **Mudar de ideia**: em **Perfil › Anúncios**, troque a escolha a qualquer momento.
- **Apagar o que o app guardou**: em **Perfil › Apagar dados locais**, remove lista, alertas, preferências, última visita e a escolha sobre anúncios. Para guardar uma cópia antes, use **Exportar backup**.
- Importante: **apagar dados locais não remove cookies que o Google já gravou**. Para isso, use o navegador.

### No navegador

Os nomes dos menus mudam entre versões.

- **Google Chrome**: ⋮ › Configurações › Privacidade e segurança › Cookies de terceiros (bloquear) ou Excluir dados de navegação (marque "Cookies e outros dados do site"). Para um site só: Configurações do site › Ver permissões e dados armazenados nos sites.
- **Safari**: no Mac, Safari › Ajustes › Privacidade › Gerenciar dados de sites (remover) e "Impedir rastreamento entre sites". No iPhone e iPad, Ajustes › Apps › Safari (ou Ajustes › Safari) › Avançado › Dados de sites, ou Limpar Histórico e Dados de Sites.
- **Mozilla Firefox**: ☰ › Configurações › Privacidade e Segurança › Cookies e dados de sites (Gerenciar dados ou Limpar dados).
- **Microsoft Edge**: ⋯ › Configurações › Cookies e permissões do site › Gerenciar e excluir cookies e dados do site.

Bloquear cookies de terceiros **não prejudica o app**: tudo funciona sem eles, só os anúncios podem deixar de aparecer.

## 7. Alterações e contato

Podemos atualizar esta política quando o app mudar (por exemplo, ao adotar outra ferramenta). A **data no topo** mostra a versão atual. Mudança que passe a coletar mais dados ou a usar nova categoria de cookies **só vale depois de novo pedido de consentimento**, e o banner voltará a aparecer.

**Encarregado de dados (DPO) e canal de privacidade: privacidade@klivfy.com.** Você pode pedir informações, acesso, correção, eliminação ou revogação de consentimento (art. 18 da LGPD). Se não for atendido, pode reclamar à **ANPD** (https://www.gov.br/anpd).

Controlador: Klivfy Tecnologia e Consultoria em TI LTDA, CNPJ 68.027.889/0001-34, Rua Pais Leme, 215, Conj 1713, Pinheiros, São Paulo/SP, CEP 05424-150. Responsável pelo Monitor Cidadão.
