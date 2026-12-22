// Conteúdo verificável do relatório local: o código SHA-256 cobre exatamente este JSON canônico,
// que o próprio relatório exibe. Quem copiar o texto e calcular o SHA-256 obtém o mesmo código.
// O código mostra que o conteúdo não mudou depois de gerado; não é assinatura nem selo do órgão público.

export const CANON_FORMAT = 'monitor-cidadao-consulta/1';

/** JSON sem espaços e com chaves em ordem alfabética; `undefined` é descartado. */
export function canonicalJson(value) {
  const norm = (v) => {
    if (Array.isArray(v)) return v.map((x) => (x === undefined ? null : norm(x)));
    if (v && typeof v === 'object') {
      return Object.fromEntries(
        Object.keys(v)
          .sort()
          .filter((k) => v[k] !== undefined)
          .map((k) => [k, norm(v[k])])
      );
    }
    return v;
  };
  return JSON.stringify(norm(value));
}

export async function sha256Hex(text, subtle = globalThis.crypto?.subtle) {
  const buf = await subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** Cada seção carrega fonte, momento da consulta e período; seção indisponível fica listada, nunca vazia. */
export function buildReportData({ person, issuedAt, sections = {}, unavailable = [] }) {
  return {
    formato: CANON_FORMAT,
    emitidoEm: issuedAt,
    pessoa: person,
    secoes: sections,
    indisponiveis: [...unavailable].sort(),
    aviso: 'Relatório gerado neste aparelho a partir de dados abertos; não é documento do órgão público.',
  };
}

export async function sealReport(data, subtle) {
  const json = canonicalJson(data);
  return { json, sha256: await sha256Hex(json, subtle) };
}

/** Confere o código com o JSON exibido. Não certifica a origem dos dados. */
export async function verifySeal(json, shown, subtle) {
  const sha256 = await sha256Hex(String(json ?? ''), subtle);
  return { ok: sha256 === String(shown ?? '').trim(), sha256 };
}

function somaCampo(anos, campo) {
  const valores = Object.values(anos || {}).map((ano) => ano?.[campo]);
  const numeros = valores.filter((v) => typeof v === 'number');
  return {
    valor: numeros.length ? numeros.reduce((a, b) => a + b, 0) : null,
    ausente: valores.length === 0 || numeros.length !== valores.length,
  };
}

/** Emendas do parlamentar. Sem registro no resumo não é falha de carga: a ligação é pelo nome. */
export function secaoEmendas(registro, { consultadoEm } = {}) {
  const fonte = registro?.fonte || 'Portal da Transparência (CGU)';
  if (!registro) {
    return {
      fonte,
      consultadoEm: consultadoEm ?? null,
      encontrado: false,
      ligacao: 'nome parlamentar',
    };
  }
  const empenhado = somaCampo(registro.anos, 'empenhado');
  const pago = somaCampo(registro.anos, 'pago');
  return {
    fonte,
    consultadoEm: consultadoEm ?? null,
    geradoEm: registro.geradoEm ?? null,
    periodo: { de: registro.desde != null ? String(registro.desde) : null, ate: registro.geradoEm ?? null },
    ligacao: 'nome parlamentar',
    encontrado: true,
    emendas: typeof registro.emendas === 'number' ? registro.emendas : null,
    especial: typeof registro.especial === 'number' ? registro.especial : null,
    empenhado: empenhado.valor,
    empenhadoParcial: empenhado.ausente,
    pago: pago.valor,
    pagoParcial: pago.ausente,
    destinos: (registro.destinos || []).slice(0, 3).map((d) => ({
      nome: d.nome ?? null,
      uf: d.uf ?? null,
      valor: typeof d.valor === 'number' ? d.valor : null,
    })),
  };
}

/** Orçamento do órgão da casa, com valor ausente preservado como nulo. */
export function secaoOrgao(dados, chave, competencia) {
  const orgao = dados?.orgaos?.find((o) => o.chave === chave);
  if (!orgao) return null;
  const v = orgao.valores || {};
  const num = (x) => (typeof x === 'number' ? x : null);
  return {
    fonte: dados.fonte?.nome || 'SIOP',
    geradoEm: dados.geradoEm ?? null,
    competencia: competencia ?? null,
    periodo: { ano: dados.ano ?? null, ate: dados.atualizadoEm ?? null },
    chave,
    orgao: orgao.nome ?? null,
    dotacaoAtualizada: num(v.dotacaoAtualizada),
    empenhado: num(v.empenhado),
    liquidado: num(v.liquidado),
    pago: num(v.pago),
  };
}
