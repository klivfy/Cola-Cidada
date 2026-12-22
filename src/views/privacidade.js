// Política de Privacidade. É a URL pública informada às lojas de aplicativos; a tabela de armazenamento fica em cookies.js.
import { APP_NAME, COMPANY_ADDRESS, COMPANY_CNPJ, COMPANY_LEGAL_NAME, PRIVACY_EMAIL } from '../brand.js';

export const PRIVACY_UPDATED = '22 de dezembro de 2026';

export function render(root) {
  root.innerHTML = `
    <a class="poderes-back row sm" href="#/perfil"><span class="mi" aria-hidden="true">arrow_back</span>Voltar ao Perfil</a>
    <div class="top"><h1>Política de Privacidade</h1></div>

    <div class="stack u-gap-24 u-maxw-680 cookie-policy">
      <section class="stack settings-section" aria-labelledby="pv-1">
        <h2 class="h2" id="pv-1">1. Quem responde por seus dados</h2>
        <p><b>Última atualização: ${PRIVACY_UPDATED}.</b></p>
        <p>${COMPANY_LEGAL_NAME}, CNPJ ${COMPANY_CNPJ}, ${COMPANY_ADDRESS}, é a controladora do ${APP_NAME}, no site e nos aplicativos que abrem o site. O ${APP_NAME} é independente e não representa nenhum órgão público.</p>
      </section>

      <section class="stack settings-section" aria-labelledby="pv-2">
        <h2 class="h2" id="pv-2">2. O que fica no seu aparelho</h2>
        <p>Não há cadastro nem conta. Quem você acompanha, alertas, consultas salvas, preferências, histórico e o domicílio opcional ficam <b>só no armazenamento deste aparelho</b> e não são enviados a nós.</p>
        <p>Acompanhar alguém pode revelar opinião política, que é dado sensível pela LGPD. Por isso acompanhar é opcional.</p>
      </section>

      <section class="stack settings-section" aria-labelledby="pv-3">
        <h2 class="h2" id="pv-3">3. Quem recebe dados de conexão</h2>
        <ul class="stack u-gap-8">
          <li><b>Cloudflare (hospedagem):</b> recebe seu endereço IP e dados técnicos do navegador para entregar as páginas e proteger contra abuso.</li>
          <li><b>Fontes oficiais:</b> Câmara dos Deputados, Senado Federal, Tesouro Nacional (Siconfi) e PNCP recebem seu IP quando o app consulta os dados ou carrega fotos. A consulta indica o que você abriu, não a sua lista salva como tal.</li>
          <li><b>Google AdSense:</b> só depois de você tocar em "Permitir anúncios". Os anúncios são não personalizados, e o Google pode gravar cookies. Detalhes na <a href="#/cookies">Política de Cookies</a>.</li>
        </ul>
        <p>Não vendemos dados e não usamos ferramentas de medição de audiência.</p>
      </section>

      <section class="stack settings-section" aria-labelledby="pv-4">
        <h2 class="h2" id="pv-4">4. Guardar, levar e apagar</h2>
        <p>Os dados do aparelho ficam até você apagar. Em <a href="#/perfil">Perfil</a> você exporta um backup, restaura ou apaga tudo. Cookies do Google são apagados nas configurações do navegador.</p>
      </section>

      <section class="stack settings-section" aria-labelledby="pv-5">
        <h2 class="h2" id="pv-5">5. Seus direitos e contato</h2>
        <p>Pelo art. 18 da LGPD (Lei 13.709/2018), você pode pedir informações, acesso, correção, eliminação ou revogação de consentimento. Encarregado de dados: <a href="mailto:${PRIVACY_EMAIL}">${PRIVACY_EMAIL}</a>. Se não for atendido, pode reclamar à <a href="https://www.gov.br/anpd" target="_blank" rel="noopener noreferrer">ANPD</a>.</p>
      </section>
    </div>`;
}
