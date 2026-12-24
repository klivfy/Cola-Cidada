import { store } from '../store.js';
import { toast, esc, $, holdToConfirm } from '../ui.js';
import { FEDERATION_UNITS, loadCidades } from '../api.js';
import { ADSENSE_CLIENT, ADSENSE_SLOTS, APP_NAME, PRIVACY_EMAIL } from '../brand.js';

// Atualizações de fichas não devem apagar um município ainda em edição.
export function onStore(root, { politicians, alerts }) {
  const summary = $('#local-summary', root);
  if (!summary) return;
  const people = politicians.length === 1 ? '1 pessoa acompanhada' : `${politicians.length} pessoas acompanhadas`;
  const records = alerts.length === 1 ? '1 alerta' : `${alerts.length} alertas`;
  summary.textContent = `${people} · ${records}`;
}

export function render(root) {
  root.innerHTML = `
    <div class="top"><h1>Perfil e dados</h1></div>

    <div class="stack u-gap-24 u-maxw-680">
      <form class="stack settings-section" id="card-domicile">
        <h2 class="h2">Domicílio eleitoral</h2>
        <p class="muted">Opcional. Quando definido, sugere Assembleia e Câmara Municipal da sua região — sem isso, o Painel não assume nenhum estado.</p>
        <div class="grid g2">
          <div>
            <label class="label" for="dom-state">Estado (UF)</label>
            <select class="input" id="dom-state">
              <option value="">Não definido</option>
              ${FEDERATION_UNITS.map((u) => `<option value="${u.uf}">${esc(u.name)} (${u.uf})</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="label" for="dom-city">Município</label>
            <select class="input" id="dom-city" disabled>
              <option value="">Escolha o estado primeiro</option>
            </select>
            <label class="label u-mt-8" for="dom-city-other" hidden>Outro município</label>
            <input class="input" id="dom-city-other" hidden placeholder="Nome do município, se não estiver na lista">
          </div>
        </div>
        <div class="row">
          <button type="submit" class="btn outlined u-align-self-flex-start" id="btn-save-domicile">Salvar domicílio</button>
          <a class="btn ghost" href="#/minha-regiao">Ver minha região</a>
        </div>
      </form>

      <section class="stack settings-section">
        <h2 class="h2">Aparência</h2>
        <p class="muted">Claro, escuro ou o mesmo do aparelho.</p>
        <div class="stack u-gap-4">
          <label class="label" for="theme-select">Tema</label>
          <select class="input" id="theme-select" aria-label="Tema da interface">
            <option value="system">Seguir o aparelho</option>
            <option value="light">Claro</option>
            <option value="dark">Escuro</option>
          </select>
        </div>
      </section>

      <section class="stack settings-section">
        <h2 class="h2">Dados neste aparelho</h2>
        <p id="local-summary"></p>
        <p class="muted">Acompanhar alguém não indica em quem você votou.</p>
        <a class="btn outlined u-align-self-flex-start" href="#/meus-politicos">Quem acompanho</a>
        <p class="muted">O site não grava cookies próprios e não mede seus acessos. <a href="#/cookies">Leia a Política de Cookies</a> · Encarregado de dados: <a href="mailto:${PRIVACY_EMAIL}">${PRIVACY_EMAIL}</a>.</p>
      </section>

      ${ADSENSE_CLIENT && ADSENSE_SLOTS.rodape ? `<section class="stack settings-section" id="ads-section">
        <h2 class="h2">Anúncios</h2>
        <p class="muted">O app pode mostrar anúncios não personalizados do Google. Ao permitir, o Google carrega scripts e pode usar cookies neste aparelho; nada do que você acompanha é enviado. Apagar os dados locais não remove cookies do Google: use as configurações do navegador. Detalhes na <a href="#/cookies">Política de Cookies</a>.</p>
        <p id="ads-status" role="status"></p>
        <button type="button" class="btn outlined u-align-self-flex-start" id="ads-toggle"></button>
      </section>` : ''}

      <section class="stack settings-section">
        <h2 class="h2">Backup e portabilidade (art. 18 da LGPD)</h2>
        <p class="muted" id="backup-limit">Para restaurar, escolha um arquivo JSON de até 5 MB. Uma senha cifra o arquivo: a lista de acompanhados é dado sensível.</p>
        <div>
          <label class="label" for="backup-pass">Senha do backup (opcional na exportação)</label>
          <input class="input" type="password" id="backup-pass" minlength="8" autocomplete="new-password" aria-describedby="backup-limit">
        </div>
        <div class="row page-actions">
          <button type="button" class="btn outlined" id="export">
            <span class="mi" aria-hidden="true">download</span>Exportar backup
          </button>
          <button type="button" class="btn outlined" id="restore" aria-describedby="backup-limit backup-error">
            <span class="mi" aria-hidden="true">upload</span>Restaurar backup
          </button>
          <input type="file" id="import-file" accept=".json,application/json" hidden>
        </div>
        <p id="backup-error" class="u-c-error" role="alert" hidden></p>
      </section>

      <section class="stack settings-section">
        <h2 class="h2">Privacidade e LGPD</h2>
        <div class="user-quick-card u-mb-12" aria-hidden="true">
          <span class="mi citizen-shield" aria-hidden="true">shield</span>
          <div class="u-flex-1">
            <b class="u-fs-13 u-d-block">Dados só neste aparelho</b>
            <span class="xs muted">Lista, alertas e preferências não saem do aparelho</span>
          </div>
        </div>
        <p class="muted">
          O ${APP_NAME} segue a <b>minimização de dados</b> (Art. 6º, III da Lei 13.709/18). A lista de quem você acompanha e o histórico de consultas neste aparelho são dados sensíveis e <b>nunca são enviados a servidores remotos</b>.
        </p>
        <h3 class="h3">De onde vêm os dados</h3>
        <div class="stack muted u-gap-8">
          <div>• <b>Dados abertos oficiais:</b> APIs da Câmara dos Deputados e do Senado Federal e arquivos públicos do TSE, disponibilizados com base na LAI (Lei 12.527/11).</div>
          <div>• <b>Sem servidor próprio:</b> o app consulta essas fontes direto do seu navegador; a lista de quem você acompanha fica só neste aparelho.</div>
          <div>• <b>Funciona offline:</b> telas e dados já consultados ficam em cache no aparelho.</div>
        </div>
      </section>

      <section class="stack u-gap-10">
        <h2 class="h2">Exclusão de dados</h2>
        <p class="muted" id="purge-warning">Apaga permanentemente a lista, os alertas, as preferências e o marco da última visita deste aparelho. Os arquivos públicos do app guardados para uso offline não contêm dados pessoais e permanecem. O cache extra guarda no máximo 40 arquivos de dados, 60 de código e 20 de outros tipos; JSON com mais de 45 dias sai e é pedido de novo.</p>
        <button type="button" class="btn danger hold-confirm u-align-self-flex-start" id="purge" aria-describedby="purge-warning purge-live">
          <span class="hold-fill" aria-hidden="true"></span>
          <span class="mi" aria-hidden="true">delete_forever</span>
          <span class="hold-label">Segure para apagar dados locais</span>
        </button>
        <p class="sr-only" id="purge-live" aria-live="polite"></p>
      </section>
    </div>`;

  const form = $('#card-domicile', root);
  const state = $('#dom-state', root);
  const city = $('#dom-city', root);
  const cityOther = $('#dom-city-other', root);
  const cityOtherLabel = root.querySelector('label[for="dom-city-other"]');
  const save = $('#btn-save-domicile', root);
  const cityValue = () => (city.value === '__outro__' ? cityOther.value.trim() : city.value.trim());
  async function fillCities(uf, selected = '') {
    city.disabled = !uf;
    cityOther.hidden = true;
    cityOtherLabel.hidden = true;
    if (!uf) {
      city.innerHTML = '<option value="">Escolha o estado primeiro</option>';
      return;
    }
    let cities = [];
    try {
      cities = (await loadCidades()).cidades.filter((c) => c.uf === uf);
    } catch {
      cities = [];
    }
    const known = cities.some((c) => c.nome === selected);
    city.innerHTML = `<option value="">Escolha o município</option>${cities
      .map((c) => `<option value="${esc(c.nome)}">${esc(c.nome)}${c.kind === 'capital' ? ' (capital)' : ''}</option>`)
      .join('')}<option value="__outro__">Outro município</option>`;
    if (selected && known) city.value = selected;
    else if (selected) {
      city.value = '__outro__';
      cityOther.hidden = false;
      cityOtherLabel.hidden = false;
      cityOther.value = selected;
    } else city.value = '';
  }
  function updateSave() {
    const saved = store.get().domicile || { state: '', city: '' };
    const nextState = state.value;
    const nextCity = cityValue();
    // UF e município andam juntos: limpar UF limpa município; UF exige município.
    const incomplete = Boolean(nextState) !== Boolean(nextCity);
    const changed = nextState !== (saved.state || '') || nextCity !== (saved.city || '');
    const canSave = changed && !incomplete;
    save.setAttribute('aria-disabled', String(!canSave));
    save.classList.toggle('primary', canSave);
    save.classList.toggle('outlined', !canSave);
  }
  function syncProfile() {
    // Uma importação que também troca o tema não passa pelo onStore da tela.
    const data = store.get();
    onStore(root, data);
    state.value = data.domicile?.state || '';
    fillCities(state.value, data.domicile?.city || '').then(updateSave);
    updateSave();
  }
  const themeSelect = $('#theme-select', root);
  const savedTheme = store.get().theme;
  themeSelect.value = savedTheme === 'light' || savedTheme === 'dark' ? savedTheme : 'system';
  themeSelect.onchange = () => store.set({ theme: themeSelect.value });

  if (ADSENSE_CLIENT && ADSENSE_SLOTS.rodape) setupAds(root);

  syncProfile();
  state.addEventListener('change', () => {
    fillCities(state.value, '').then(updateSave);
  });
  city.addEventListener('change', () => {
    const other = city.value === '__outro__';
    cityOther.hidden = !other;
    cityOtherLabel.hidden = !other;
    if (!other) cityOther.value = '';
    updateSave();
  });
  form.oninput = updateSave;
  form.onsubmit = (event) => {
    event.preventDefault();
    if (save.getAttribute('aria-disabled') === 'true') return;
    try {
      store.setDomicile(state.value, cityValue());
      syncProfile();
      toast('Domicílio eleitoral atualizado.');
    } catch {
      // O aviso global de armazenamento já explica a falha. Preservar a edição.
    }
  };

  $('#export', root).onclick = async () => {
    const password = $('#backup-pass', root).value;
    let body = store.exportJson();
    let name = `monitor-cidadao-backup-${new Date().toISOString().slice(0, 10)}.json`;
    if (password) {
      try {
        const { encryptBackup } = await import('../backup-crypto.js');
        body = await encryptBackup(body, password);
        name = name.replace(/\.json$/, '.cifrado.json');
      } catch (err) {
        toast(err.message || 'Não foi possível cifrar o backup.', 'error');
        return;
      }
    } else if (!confirm('Exportar sem senha? O arquivo mostra quem você acompanha. Cancele e informe uma senha para cifrar.')) {
      return;
    }
    const a = document.createElement('a');
    const url = URL.createObjectURL(new Blob([body], { type: 'application/json' }));
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    toast(password ? 'Backup cifrado exportado.' : 'Backup exportado com sucesso.');
  };

  const restore = $('#restore', root);
  const fileInput = $('#import-file', root);
  const error = $('#backup-error', root);
  let attempt = 0;
  function finishRestore(message = '') {
    error.textContent = message;
    error.hidden = !message;
    restore.removeAttribute('aria-busy');
    restore.focus();
  }
  restore.onclick = () => {
    attempt++;
    finishRestore();
    fileInput.value = '';
    fileInput.click();
  };
  fileInput.oncancel = () => finishRestore();
  fileInput.onchange = async () => {
    const file = fileInput.files[0];
    const current = ++attempt;
    if (!file) return finishRestore();
    if (file.size > 5_000_000) return finishRestore('O backup excede o limite de 5 MB. Escolha um arquivo menor.');
    restore.setAttribute('aria-busy', 'true');
    let text = await file.text().catch(() => null);
    if (current !== attempt || !restore.isConnected || location.hash !== '#/perfil') return;
    if (text === null) return finishRestore('Não foi possível ler o arquivo de backup. Tente novamente.');
    try {
      const cryptoBackup = await import('../backup-crypto.js');
      if (cryptoBackup.isEncryptedBackup(text)) {
        const password = $('#backup-pass', root).value;
        if (!password) return finishRestore('Este backup está cifrado. Informe a senha e escolha o arquivo de novo.');
        text = await cryptoBackup.decryptBackup(text, password);
      }
    } catch (err) {
      return finishRestore(err.message || 'Não foi possível abrir o backup cifrado.');
    }
    const preview = store.previewImport(text);
    if (!preview) return finishRestore('Arquivo de backup inválido. Escolha um JSON exportado pelo aplicativo.');
    const valid = window.confirm(`Backup versão ${preview.version}\n${preview.politicians} pessoa(s) acompanhada(s)\n${preview.alerts} alerta(s)\n${preview.saved} registro(s) guardado(s)\n${preview.queries} consulta(s) salva(s)\nDomicílio: ${preview.domicile}\nTema: ${preview.theme}\n\nRestaurar? Isto substituirá a lista, os alertas, os registros guardados, as consultas salvas, o domicílio e todas as preferências atuais deste aparelho.`);
    if (!valid) return finishRestore();
    if (!store.importJson(text)) {
      return finishRestore('Não foi possível restaurar o backup. Confira o arquivo e o espaço disponível no aparelho.');
    }
    syncProfile();
    finishRestore();
    toast('Dados restaurados com sucesso!');
  };

  holdToConfirm($('#purge', root), {
    live: $('#purge-live', root),
    onConfirm: () => {
      attempt++;
      restore.removeAttribute('aria-busy');
      error.hidden = true;
      try {
        store.purge();
        syncProfile();
        toast('Dados locais apagados.', 'delete');
      } catch {
        toast('Não foi possível apagar os dados locais.', 'error');
      }
    },
  });
}

async function setupAds(root) {
  const { adsConfigured, getConsent, setConsent } = await import('../ads.js');
  const section = $('#ads-section', root);
  if (!adsConfigured()) { section.hidden = true; return; }
  const status = $('#ads-status', root);
  const toggle = $('#ads-toggle', root);
  const paint = () => {
    const granted = getConsent() === 'granted';
    status.textContent = granted ? 'Anúncios permitidos.' : getConsent() === 'denied' ? 'Anúncios desligados.' : 'Você ainda não escolheu.';
    toggle.textContent = granted ? 'Desligar anúncios' : 'Permitir anúncios';
  };
  toggle.onclick = () => {
    const turningOff = getConsent() === 'granted';
    setConsent(turningOff ? 'denied' : 'granted');
    paint();
    if (turningOff) toast('Anúncios desligados.');
  };
  paint();
}
