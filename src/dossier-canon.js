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
