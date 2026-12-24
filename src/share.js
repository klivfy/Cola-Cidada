// Geração de cards visuais cívicos para redes sociais (WhatsApp, Stories, Instagram)
import { modal, esc, toast, brl, fmtDate, photoUrl } from './ui.js';
import { partyOrBirth } from './simbolos.js';
import { APP_NAME, FILE_SLUG } from './brand.js';

export async function createCardImage({ politician, title, highlight, badge, badgeColor = '#176b3a', detailText }) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext('2d');

  // Fundo neutro, com os tons da marca aplicados apenas em elementos de destaque.
  ctx.fillStyle = '#f7f8f5';
  ctx.fillRect(0, 0, 1080, 1080);

  // 2. Moldura e Cartão Interno
  ctx.strokeStyle = '#c5cec6';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(50, 50, 980, 980, 36);
  ctx.stroke();

  const typeface = '"Public Sans", system-ui, sans-serif';
  const brandMark = APP_NAME.toUpperCase();

  // 3. Cabeçalho Marca Cívica
  ctx.fillStyle = '#176b3a';
  let brandSize = 30;
  ctx.font = `bold ${brandSize}px ${typeface}`;
  while (ctx.measureText(brandMark).width > 900 && brandSize > 18) {
    brandSize -= 1;
    ctx.font = `bold ${brandSize}px ${typeface}`;
  }
  ctx.fillText(brandMark, 90, 130);

  ctx.fillStyle = '#465149';
  ctx.font = `600 24px ${typeface}`;
  ctx.fillText('CONSULTA A DADOS ABERTOS · MANDATO EM EXERCÍCIO', 90, 170);

  ctx.fillStyle = '#c5cec6';
  ctx.fillRect(90, 200, 900, 2);

  // 4. Foto e Dados do Parlamentar
  let imgLoaded = false;
  if (politician.photo) {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise((resolve) => {
        img.onload = () => { imgLoaded = true; resolve(); };
        img.onerror = () => resolve();
        img.src = photoUrl(politician.photo);
        // Timeout de 2.5s se a foto demorar
        setTimeout(resolve, 2500);
      });

      if (imgLoaded) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(170, 310, 75, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(img, 95, 235, 150, 150);
        ctx.restore();

        ctx.strokeStyle = '#2b8050';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(170, 310, 77, 0, Math.PI * 2);
        ctx.stroke();
      }
    } catch {
      imgLoaded = false;
    }
  }

  const textStartX = imgLoaded ? 280 : 90;

  ctx.fillStyle = '#1b211d';
  ctx.font = `bold 44px ${typeface}`;
  ctx.fillText(politician.name.slice(0, 32), textStartX, 290);

  ctx.fillStyle = '#465149';
  ctx.font = `600 30px ${typeface}`;
  const roleLabel =
    politician.roleKey === 'dep-federal'
      ? 'Deputado Federal'
      : politician.roleKey === 'senador'
      ? 'Senador da República'
      : politician.roleKey === 'dep-estadual'
      ? 'Deputado Estadual'
      : politician.roleKey === 'conselheiro-cnj'
      ? 'Conselheiro do CNJ'
      : String(politician.roleKey || '').startsWith('ministro-')
      ? `Ministro do ${String(politician.roleKey).replace('ministro-', '').toUpperCase()}`
      : 'Parlamentar';
  ctx.fillText([roleLabel, partyOrBirth(politician)].filter(Boolean).join(' · '), textStartX, 340);

  // 5. Bloco de Conteúdo / Matéria Fiscalizada
  ctx.fillStyle = '#ecefeb';
  ctx.beginPath();
  ctx.roundRect(90, 420, 900, 420, 28);
  ctx.fill();

  ctx.fillStyle = '#465149';
  ctx.font = `bold 24px ${typeface}`;
  ctx.fillText(title.toUpperCase(), 130, 470);

  // Quebra de texto do texto principal
  ctx.fillStyle = '#1b211d';
  ctx.font = `600 36px ${typeface}`;
  const words = highlight.split(' ');
  let line = '';
  let y = 530;
  for (const w of words) {
    const test = line + w + ' ';
    if (ctx.measureText(test).width > 820 && line !== '') {
      ctx.fillText(line, 130, y);
      line = w + ' ';
      y += 50;
      if (y > 670) {
        line += '…';
        break;
      }
    } else {
      line = test;
    }
  }
  ctx.fillText(line, 130, y);

  // Badge em Destaque (ex: VOTOU SIM, R$ 42.150,00)
  let badgeWidth = 0;
  if (badge) {
    const badgeY = 730;
    ctx.font = `bold 28px ${typeface}`;
    badgeWidth = Math.min(820, Math.max(340, ctx.measureText(badge).width + 48));
    ctx.fillStyle = badgeColor;
    ctx.beginPath();
    ctx.roundRect(130, badgeY, badgeWidth, 70, 20);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(badge, 130 + badgeWidth / 2, badgeY + 46);
    ctx.textAlign = 'left';
  }

  if (detailText) {
    ctx.fillStyle = '#465149';
    ctx.font = `500 24px ${typeface}`;
    const detailX = badge ? Math.min(130 + badgeWidth + 24, 700) : 130;
    ctx.fillText(detailText, detailX, 775);
  }

  // 6. Rodapé Oficial
  ctx.fillStyle = '#68736b';
  ctx.font = `500 22px ${typeface}`;
  ctx.fillText('FONTE: DADOS ABERTOS OFICIAIS (CÂMARA / SENADO / TSE)', 90, 900);
  ctx.fillText(`GERADO EM ${new Date().toLocaleDateString('pt-BR')} · DADOS SÓ NESTE APARELHO (LGPD)`, 90, 935);

  return canvas;
}

export async function openShareModal({ politician, title, highlight, badge, badgeColor, detailText }) {
  const { el, close } = modal(`
    <div class="row between">
      <div class="row">
        <span class="mi u-c-primary u-fs-24" aria-hidden="true">share</span>
        <h3 class="h2 u-fs-16">Card Cívico para Redes Sociais</h3>
      </div>
      <button class="btn icon ghost" data-close aria-label="Fechar"><span class="mi" aria-hidden="true">close</span></button>
    </div>

    <div class="stack u-ai-center u-gap-12 u-mt-8">
      <div id="card-preview-wrap" class="u-width-100pct u-maxw-380 u-aspect-ratio-1 u-br-18 u-overflow-hidden u-box-shadow-bbbad4 u-bg-s2 u-d-grid u-place-items-center">
        <div class="row"><span class="spin"></span><span class="muted">Renderizando card em alta resolução…</span></div>
      </div>
      <p class="sm muted u-ta-center">Card formatado para WhatsApp, Telegram, X (Twitter) e Instagram Stories.</p>
    </div>

    <div class="row between u-mt-14">
      <button class="btn primary" id="btn-download-png" disabled><span class="mi" aria-hidden="true">download</span>Baixar Imagem PNG</button>
      <button class="btn sm" id="btn-share-native" disabled><span class="mi" aria-hidden="true">send</span>Enviar / Compartilhar</button>
    </div>
  `);

  const previewWrap = el.querySelector('#card-preview-wrap');
  const btnDownload = el.querySelector('#btn-download-png');
  const btnShare = el.querySelector('#btn-share-native');

  try {
    const canvas = await createCardImage({ politician, title, highlight, badge, badgeColor, detailText });
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    previewWrap.innerHTML = '';
    previewWrap.appendChild(canvas);

    btnDownload.disabled = false;
    btnShare.disabled = false;

    btnDownload.onclick = () => {
      const link = document.createElement('a');
      const cleanName = (politician.name || 'politico').toLowerCase().replace(/\s+/g, '-');
      link.download = `${FILE_SLUG}-${cleanName}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      toast('Card baixado com sucesso!');
    };

    btnShare.onclick = async () => {
      canvas.toBlob(async (blob) => {
        if (!blob) return;
        const file = new File([blob], `${FILE_SLUG}-${politician.name}.png`, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({
              title: `${APP_NAME}: ${politician.name}`,
              text: `${highlight} — Confira no ${APP_NAME}:`,
              files: [file],
            });
            toast('Compartilhado com sucesso!');
          } catch (err) {
            if (err.name !== 'AbortError') toast('Compartilhamento cancelado ou não suportado.', 'info');
          }
        } else {
          // Fallback para download
          btnDownload.click();
        }
      }, 'image/png');
    };
  } catch {
    previewWrap.innerHTML = '<p class="muted" role="status">Não foi possível gerar o card agora. Feche e tente de novo.</p>';
  }
}
