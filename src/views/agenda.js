import { upcomingAgenda } from '../api.js';
import { esc, fmtDate, showSourceError, skeleton, $ } from '../ui.js';

function icsDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function downloadIcs(event) {
  const start = icsDate(event.start);
  if (!start) return;
  const body = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Monitor Cidadao//Agenda//PT',
    'BEGIN:VEVENT',
    `UID:${event.id}@monitor-cidadao`,
    `DTSTART:${start}`,
    `SUMMARY:${String(event.description || event.type || 'Evento').replace(/\n/g, ' ')}`,
    `DESCRIPTION:${String(event.url || '')}`,
    `URL:${event.url || ''}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const blob = new Blob([body], { type: 'text/calendar' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `evento-${event.id}.ics`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export async function render(root) {
  root.innerHTML = `
    <div class="top">
      <div>
        <a class="poderes-back row sm" href="#/inicio"><span class="mi" aria-hidden="true">arrow_back</span>Voltar ao Resumo</a>
        <h1>Agenda legislativa</h1>
        <p>Próximos eventos oficiais da Câmara dos Deputados. A agenda do Senado não entra aqui: a fonte pública usada pelo app ainda não cobre essa casa.</p>
      </div>
    </div>
    <div id="agenda-page" class="stack u-gap-12">${skeleton('Carregando a agenda da Câmara…', 2)}</div>`;
  await loadEvents($('#agenda-page', root));
}

async function loadEvents(box) {
  try {
    const events = await upcomingAgenda(30);
    if (!events.length) {
      box.innerHTML = '<p class="muted">Nenhum evento futuro publicado pela Câmara neste intervalo.</p>';
      return;
    }
    box.innerHTML = events
      .map(
        (e) => `<article class="card stack u-gap-6">
          <b>${esc(e.description || e.type || 'Evento')}</b>
          <span class="sm muted">${esc(fmtDate(e.start) || '')} · ${esc(e.organName || e.organ || 'Câmara')} ${e.place ? `· ${esc(e.place)}` : ''}</span>
          <div class="row">
            ${e.url ? `<a class="btn outlined sm" href="${esc(e.url)}" target="_blank" rel="noopener noreferrer">Ver na Câmara</a>` : ''}
            <button type="button" class="btn ghost sm" data-ics="${esc(e.id)}">Baixar para a agenda</button>
          </div>
        </article>`
      )
      .join('');
    const byId = new Map(events.map((e) => [String(e.id), e]));
    box.querySelectorAll('[data-ics]').forEach((btn) => {
      btn.onclick = () => downloadIcs(byId.get(btn.dataset.ics));
    });
  } catch {
    showSourceError(box, 'Não foi possível carregar a agenda da Câmara agora.', () => loadEvents(box));
  }
}
