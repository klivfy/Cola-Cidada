// Regras de "quem entra e quem sai": cruza quem está no cargo com os eleitos de 2026, sem rede e sem disco.
import { norm, titleCase } from './tse.mjs';

const clean = (s) => norm(String(s || '')).replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const words = (s) => new Set(clean(s).split(' ').filter((w) => w.length > 2 && !['DOS', 'DAS', 'DEP', 'GOV'].includes(w)));
const shares = (a, b) => [...a].some((w) => b.has(w));

/**
 * A mesma pessoa? Na ordem: título de eleitor (só entre arquivos do TSE), nome civil idêntico, ou mesma data de
 * nascimento com alguma palavra do nome em comum (a Câmara e o Senado não publicam o título).
 */
export function samePerson(current, row) {
  if (current.titulo && current.titulo === row.NR_TITULO_ELEITORAL_CANDIDATO) return true;
  if (current.nome && clean(current.nome) === clean(row.NM_CANDIDATO)) return true;
  if (!current.nasc || current.nasc !== row.DT_NASCIMENTO) return false;
  return shares(words(`${current.nome} ${current.apelido || ''}`), words(`${row.NM_CANDIDATO} ${row.NM_URNA_CANDIDATO}`));
}

export const DESTINOS = {
  PRESIDENTE: 'a Presidência',
  'VICE-PRESIDENTE': 'a Vice-Presidência',
  GOVERNADOR: 'o governo do estado',
  'VICE-GOVERNADOR': 'o cargo de vice-governador',
  SENADOR: 'o Senado',
  'DEPUTADO FEDERAL': 'a Câmara dos Deputados',
  'DEPUTADO ESTADUAL': 'a Assembleia',
  'DEPUTADO DISTRITAL': 'a Câmara Legislativa',
};

const urna = (r) => titleCase(r.NM_URNA_CANDIDATO && !r.NM_URNA_CANDIDATO.startsWith('#') ? r.NM_URNA_CANDIDATO : r.NM_CANDIDATO);
const byName = (a, b) => a.nome.localeCompare(b.nome, 'pt-BR');

/**
 * Um cargo num estado. `current`: quem está no cargo ({ exibir, partido, nome, apelido, nasc, titulo }).
 * `elected`: linhas do TSE eleitas para o mesmo cargo. `others`: eleitos do estado para qualquer cargo (destino de quem sai).
 */
export function compare(current, elected, others = []) {
  const left = new Set(elected);
  const out = [];
  for (const person of current) {
    const row = [...left].find((r) => samePerson(person, r));
    if (row) {
      left.delete(row);
      out.push({ s: 'continua', nome: person.exibir, partido: row.SG_PARTIDO });
      continue;
    }
    const other = others.find((r) => DESTINOS[r.DS_CARGO] && !elected.includes(r) && samePerson(person, r));
    out.push({ s: 'sai', nome: person.exibir, partido: person.partido, ...(other ? { para: DESTINOS[other.DS_CARGO] } : {}) });
  }
  for (const row of left) out.push({ s: 'entra', nome: urna(row), partido: row.SG_PARTIDO });
  return out.sort(byName);
}

/**
 * Senado: só as cadeiras com mandato até 31/01/2027 foram a voto. Das outras, quem se elegeu para o Executivo
 * deixa a vaga ao suplente; o resto segue no mandato.
 */
export function compareSenate(current, elected, others = []) {
  const executive = others.filter((r) => /PRESIDENTE|GOVERNADOR/.test(r.DS_CARGO));
  const up = current.filter((p) => p.fim <= '2027-01-31');
  const kept = current
    .filter((p) => p.fim > '2027-01-31')
    .map((p) => {
      const other = executive.find((r) => samePerson(p, r));
      return other
        ? { s: 'sai', nome: p.exibir, partido: p.partido, para: DESTINOS[other.DS_CARGO] }
        : { s: 'segue', nome: p.exibir, partido: p.partido };
    });
  return [...compare(up, elected, others), ...kept].sort(byName);
}
