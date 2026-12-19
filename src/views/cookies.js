// Política de Cookies. Texto-fonte em docs/politica-de-cookies.md: mantenha os dois alinhados.
import { APP_NAME, COMPANY_ADDRESS, COMPANY_CNPJ, COMPANY_LEGAL_NAME, PRIVACY_EMAIL, SITE_ORIGIN } from '../brand.js';

export const COOKIES_UPDATED = '19 de dezembro de 2026';

export function render(root) {
  root.innerHTML = `
    <a class="poderes-back row sm" href="#/perfil"><span class="mi" aria-hidden="true">arrow_back</span>Voltar ao Perfil</a>
    <div class="top"><h1>Política de Cookies</h1></div>

    <div class="stack u-gap-24 u-maxw-680 cookie-policy">
      <section class="stack settings-section" aria-labelledby="ck-1">
        <h2 class="h2" id="ck-1">1. Introdução e data de atualização</h2>
        <p><b>Última atualização: ${COOKIES_UPDATED}.</b></p>
        <p>Esta política explica, em linguagem simples, o que o ${APP_NAME} (${SITE_ORIGIN.replace('https://', '')}) guarda no seu aparelho, para que serve e como você controla. Ela complementa a seção <b>Privacidade e LGPD</b> do <a href="#/perfil">Perfil</a> e segue a Lei Geral de Proteção de Dados (Lei 13.709/2018) e o Guia Orientativo de Cookies da ANPD.</p>
        <ul class="stack u-gap-8">
          <li><b>O site não grava cookies próprios.</b></li>
          <li><b>Não usamos ferramentas de medição de audiência, pixels de rede social, vídeos incorporados nem mapas de terceiros.</b></li>
          <li>O que o app guarda (sua lista de acompanhados, preferências) fica no <b>armazenamento local do navegador</b>, não em cookies, e <b>nunca é enviado a nós</b>.</li>
          <li><b>Só existe cookie de terceiro se você clicar em "Permitir anúncios"</b>: aí o Google AdSense passa a carregar e pode gravar cookies. Sem esse clique, nenhum script do Google é carregado.</li>
        </ul>
      </section>

      <section class="stack settings-section" aria-labelledby="ck-2">
        <h2 class="h2" id="ck-2">2. O que são cookies</h2>
        <p><b>Cookies</b> são pequenos arquivos de texto que um site grava no seu navegador para lembrar algo: um idioma, um login, uma preferência. Quando o cookie vem do próprio site, ele é <b>de primeira parte</b>. Quando vem de outra empresa (por exemplo, de um serviço de anúncios), é <b>de terceiros</b>.</p>
        <p>Há tecnologias parecidas que não são cookies, mas também guardam informação no aparelho:</p>
        <ul class="stack u-gap-8">
          <li><b>Armazenamento local (<code>localStorage</code>):</b> espaço do navegador onde o app salva suas escolhas. Ao contrário dos cookies, não é enviado automaticamente a servidores.</li>
          <li><b>Cache do service worker:</b> cópia dos arquivos públicos do app, para abrir mais rápido e funcionar sem internet.</li>
        </ul>
        <p>Para ser transparente, esta política lista as três coisas.</p>
      </section>

      <section class="stack settings-section" aria-labelledby="ck-3">
        <h2 class="h2" id="ck-3">3. Categorias utilizadas e base legal</h2>
        <h3 class="h3">Estritamente necessários</h3>
        <p>Não há cookies nesta categoria. Há armazenamento local e cache offline para o app funcionar e lembrar suas escolhas neste aparelho. Base legal: <b>legítimo interesse</b> (art. 7º, IX), por serem indispensáveis ao serviço que você pediu e não exporem seus dados. A lista de acompanhados só é gravada quando você escolhe acompanhar alguém.</p>
        <h3 class="h3">Desempenho e medição de audiência</h3>
        <p><b>Não usamos.</b> Não medimos acessos nem comportamento.</p>
        <h3 class="h3">Funcionais</h3>
        <p>Apenas armazenamento local de preferências, como tema e domicílio opcional. Base legal: legítimo interesse para preferências de funcionamento e <b>consentimento</b> (art. 7º, I) para o que você informa por vontade própria, como o domicílio.</p>
        <h3 class="h3">Publicidade</h3>
        <p><b>Só depois do seu consentimento:</b> Google AdSense, com anúncios <b>não personalizados</b>, para ajudar a manter o app. Base legal: <b>consentimento</b> (art. 7º, I), pedido antes de qualquer script do Google.</p>
        <p class="muted">Opinião política é dado pessoal sensível. Por isso, a lista de quem você acompanha <b>nunca é compartilhada</b> com anunciantes ou com o Google, e os anúncios não usam o que você consulta no app.</p>
      </section>

      <section class="stack settings-section" aria-labelledby="ck-4">
        <h2 class="h2" id="ck-4">4. Tabela de cookies e armazenamento</h2>
        <div class="table-wrap cookie-table-wrap" tabindex="0" role="region" aria-label="Cookies">
          <table class="party-table cookie-table">
            <caption class="table-caption">Cookies</caption>
            <thead><tr><th scope="col">Nome / Provedor</th><th scope="col">Finalidade</th><th scope="col">Categoria</th><th scope="col">Retenção</th></tr></thead>
            <tbody>
              <tr><th scope="row">Nenhum cookie próprio (${APP_NAME})</th><td>O site não grava cookies.</td><td>Não se aplica</td><td>Não se aplica</td></tr>
              <tr><th scope="row">Google AdSense (domínios google.com, doubleclick.net e googlesyndication.com), por exemplo <code>__gads</code>, <code>__gpi</code>, <code>__eoi</code></th><td>Limitar a frequência de anúncios, medir e prevenir fraude e abuso. Com anúncios não personalizados, não formam perfil de interesses.</td><td>Publicidade, só após consentimento</td><td>Persistente. Prazos definidos pelo Google, em geral de 6 a 13 meses.</td></tr>
            </tbody>
          </table>
        </div>
        <div class="table-wrap cookie-table-wrap" tabindex="0" role="region" aria-label="Armazenamento local e cache">
          <table class="party-table cookie-table">
            <caption class="table-caption">Armazenamento local e cache (não são cookies)</caption>
            <thead><tr><th scope="col">Nome / Provedor</th><th scope="col">Finalidade</th><th scope="col">Categoria</th><th scope="col">Retenção</th></tr></thead>
            <tbody>
              <tr><th scope="row"><code>monitor-cidadao:v1</code> (${APP_NAME}, localStorage)</th><td>Quem você acompanha, alertas, consultas salvas, tema, domicílio opcional e histórico.</td><td>Necessário e funcional</td><td>Persistente, até você apagar no Perfil ou limpar os dados do navegador.</td></tr>
              <tr><th scope="row"><code>monitor-cidadao:visit</code> (${APP_NAME}, localStorage)</th><td>Marco da última visita, para o resumo "Desde sua última visita".</td><td>Funcional</td><td>Persistente, até você apagar.</td></tr>
              <tr><th scope="row"><code>monitor-cidadao:ads-consent</code> (${APP_NAME}, localStorage)</th><td>Sua resposta ao pedido sobre anúncios. Só existe se o bloco de anúncios estiver ativo.</td><td>Necessário (registro de consentimento)</td><td>Persistente, até você mudar a escolha ou apagar.</td></tr>
              <tr><th scope="row"><code>monitor-cidadao-v*</code> e <code>monitor-cidadao-fotos-v*</code> (${APP_NAME}, Cache Storage)</th><td>Cópia de arquivos públicos do app (telas, dados abertos, fotos) para uso offline. Sem dados pessoais.</td><td>Necessário</td><td>Persistente. A versão antiga é descartada quando o app atualiza.</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="stack settings-section" aria-labelledby="ck-5">
        <h2 class="h2" id="ck-5">5. Cookies e conexões de terceiros</h2>
        <ul class="stack u-gap-8">
          <li><b>Google AdSense (Google LLC):</b> carregado <b>somente depois de "Permitir anúncios"</b>, numa página isolada dentro do bloco de publicidade. O Google recebe seu endereço IP e dados do navegador e da página, e pode gravar cookies. O app pede anúncios não personalizados e não envia o que você acompanha ou consulta. O anúncio roda em um quadro isolado (iframe com sandbox), que não consegue ler o armazenamento local do app. <a href="https://policies.google.com/technologies/ads" target="_blank" rel="noopener noreferrer">Política de anúncios do Google</a>.</li>
          <li><b>Cloudflare (hospedagem e entrega):</b> recebe seu IP para entregar as páginas e proteger contra abuso. Na última verificação (19/12/2026), as respostas do site não definiam cookies.</li>
          <li><b>Fontes públicas oficiais:</b> para exibir votações, gastos e contratos, o seu navegador consulta direto Câmara dos Deputados, Senado Federal, Tesouro Nacional (Siconfi), PNCP, TSE e Portal da Transparência, e carrega fotos de camara.leg.br e senado.leg.br. Esses órgãos recebem seu IP, como em qualquer acesso aos sites deles. <b>O ${APP_NAME} não envia a eles quem você acompanha</b> e não usa cookies nessas consultas.</li>
        </ul>
        <p class="muted">Fontes tipográficas e ícones são servidos pelo próprio site, sem pedido a terceiros.</p>
      </section>

      <section class="stack settings-section" aria-labelledby="ck-6">
        <h2 class="h2" id="ck-6">6. Como gerenciar ou desativar</h2>
        <h3 class="h3">No site</h3>
        <ul class="stack u-gap-8">
          <li><b>Banner de anúncios:</b> o bloco "Publicidade" oferece <b>Permitir anúncios</b> ou <b>Agora não</b>. As duas opções têm o mesmo peso, e com "Agora não" nada é carregado do Google. O bloco não aparece no Perfil nem nesta página, que já têm a escolha e a explicação.</li>
          <li><b>Mudar de ideia:</b> em <a href="#/perfil">Perfil</a> › Anúncios, troque a escolha quando quiser.</li>
          <li><b>Apagar o que o app guardou:</b> em Perfil › Apagar dados locais. Remove lista, alertas, preferências, última visita e a escolha sobre anúncios. Para guardar uma cópia antes, use Exportar backup.</li>
          <li><b>Atenção:</b> apagar dados locais <b>não remove cookies que o Google já gravou</b>. Para isso, use o navegador.</li>
        </ul>
        <h3 class="h3">No navegador</h3>
        <p class="muted">Os nomes dos menus mudam entre versões.</p>
        <ul class="stack u-gap-8">
          <li><b>Google Chrome:</b> menu ⋮ › Configurações › Privacidade e segurança › Cookies de terceiros (bloquear) ou Excluir dados de navegação (marque "Cookies e outros dados do site").</li>
          <li><b>Safari:</b> no Mac, Safari › Ajustes › Privacidade › Gerenciar dados de sites. No iPhone e iPad, Ajustes › Apps › Safari › Avançado › Dados de sites (em versões antigas, Ajustes › Safari).</li>
          <li><b>Mozilla Firefox:</b> menu ☰ › Configurações › Privacidade e Segurança › Cookies e dados de sites.</li>
          <li><b>Microsoft Edge:</b> menu ⋯ › Configurações › Cookies e permissões do site › Gerenciar e excluir cookies e dados do site.</li>
        </ul>
        <p class="muted">Bloquear cookies de terceiros não prejudica o app: tudo funciona sem eles, e só os anúncios podem deixar de aparecer.</p>
      </section>

      <section class="stack settings-section" aria-labelledby="ck-7">
        <h2 class="h2" id="ck-7">7. Alterações e contato</h2>
        <p>Podemos atualizar esta política quando o app mudar. A <b>data no topo</b> mostra a versão atual. Mudança que passe a usar uma nova categoria de cookies só vale depois de novo pedido de consentimento, e o banner volta a aparecer.</p>
        <p><b>Encarregado de dados (DPO) e canal de privacidade:</b> <a href="mailto:${PRIVACY_EMAIL}">${PRIVACY_EMAIL}</a>. Você pode pedir informações, acesso, correção, eliminação ou revogação de consentimento (art. 18 da LGPD). Se não for atendido, pode reclamar à <a href="https://www.gov.br/anpd" target="_blank" rel="noopener noreferrer">ANPD</a>.</p>
        <p class="muted">Controlador: ${COMPANY_LEGAL_NAME}, CNPJ ${COMPANY_CNPJ}, ${COMPANY_ADDRESS}. Responsável pelo ${APP_NAME}.</p>
      </section>
    </div>`;
}
