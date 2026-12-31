// Busca geral: pessoas do diretório já carregável, sem enviar o termo para fora do aparelho.
import { FEDERATION_UNITS, allDeputies, allSenators, allStateDeputies, loadExecutive, loadPoloMayors, loadCourt } from './api.js';
import { COURT_SECTIONS } from './judiciario.js';

const fold = (s) => String(s || '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

function hit(person, tipo, fonte) {
  return {
    id: person.id,
    name: person.name,
    tipo,
    fonte,
    detalhe: [person.party, person.uf || person.state, person.city].filter(Boolean).join(' · '),
    person,
  };
}

const LINKING = new Set(['a', 'o', 'e', 'de', 'da', 'do', 'das', 'dos', 'em', 'no', 'na', 'por', 'pelo', 'pela']);
// O cargo vale nas duas formas: quem digita "deputada" procura o mesmo cargo de "Deputado federal".
const FEMININE = { Governador: 'Governadora', Prefeito: 'Prefeita', Senador: 'Senadora', 'Deputado federal': 'Deputada federal', 'Deputado estadual': 'Deputada estadual' };

/** Cada palavra da busca precisa aparecer em algum campo; sigla de duas letras (UF, partido) só vale inteira. */
export function matcher(query) {
  const words = fold(query).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const relevant = words.filter((w) => !LINKING.has(w));
  const terms = relevant.length ? relevant : words;
  const alone = terms.length === 1;
  return (person, tipo = '') => {
    const text = fold([person.name, person.fullName, person.party, person.uf, person.state, person.city, person.role, person.house, tipo, FEMININE[tipo]].filter(Boolean).join(' | '));
    const tokens = new Set(text.split(/[^\p{L}\p{N}]+/u));
    return terms.length > 0 && terms.every((w) => (w.length <= 2 && !alone ? tokens.has(w) : text.includes(w)));
  };
}

export async function searchAll(query, { uf = '' } = {}) {
  const q = fold(query).trim();
  if (q.length < 2) return { rows: [], failed: [] };
  const matches = matcher(query);
  const out = [];
  const failed = []; // fontes que não responderam: a tela avisa, para ausência não parecer resultado
  const push = (list, tipo, fonte) => {
    for (const person of list || []) if (matches(person, tipo)) out.push(hit(person, tipo, fonte));
  };

  const [exec, deputies, senators, polos] = await Promise.all([
    loadExecutive().catch(() => (failed.push('Presidência, governadores e prefeitos'), null)),
    allDeputies().catch(() => (failed.push('Câmara dos Deputados'), [])),
    allSenators().catch(() => (failed.push('Senado Federal'), [])),
    loadPoloMayors().catch(() => (failed.push('prefeitos de cidades fora das capitais'), [])),
  ]);
  if (exec) {
    push(exec.presidente, 'Presidência', 'TSE e conferência de ocupantes');
    push(exec.governadores, 'Governador', 'TSE e conferência de ocupantes');
    push(exec.prefeitos, 'Prefeito', 'TSE e conferência de ocupantes');
  }
  push(polos, 'Prefeito', 'TSE');
  push(
    (deputies || []).map((d) => ({ ...d, id: `camara-${d.camaraId}`, uf: d.uf, roleKey: 'dep-federal' })),
    'Deputado federal',
    'Câmara dos Deputados'
  );
  push(
    (senators || []).map((s) => ({ ...s, id: `senado-${s.senadoId}`, roleKey: 'senador' })),
    'Senador',
    'Senado Federal'
  );

  // A UF do domicílio vem primeiro no resultado; as outras são sempre consultadas.
  const units = [...FEDERATION_UNITS].sort((a, b) => (b.uf === uf) - (a.uf === uf));
  // Uma UF que falha não derruba o restante da busca.
  const states = await Promise.all(units.map((u) => allStateDeputies(u.uf).catch(() => (failed.push(`deputados estaduais (${u.uf})`), []))));
  for (const rows of states) push(rows.map((d) => ({ ...d, uf: d.uf || d.state, roleKey: 'dep-estadual' })), 'Deputado estadual', 'TSE');

  await Promise.all(
    COURT_SECTIONS.map(async (court) => {
      try {
        const data = await loadCourt(court.key);
        push(
          (data.ministros || []).map((m) => ({ ...m, roleKey: m.roleKey || court.roleKey })),
          court.label,
          court.fonte || 'Tribunal'
        );
      } catch {
        failed.push(court.label); // fica de fora, sem inventar resultado
      }
    })
  );

  return { rows: out, failed };
}

export async function findPersonById(id) {
  const wanted = String(id || '');
  if (!wanted) return null;
  const [exec, deputies, senators, polos] = await Promise.all([
    loadExecutive().catch(() => null),
    allDeputies().catch(() => []),
    allSenators().catch(() => []),
    loadPoloMayors().catch(() => []),
  ]);
  const pool = [
    ...(exec ? [...exec.presidente, ...exec.governadores, ...exec.prefeitos] : []),
    ...(polos || []),
    ...(deputies || []).map((d) => ({ ...d, id: `camara-${d.camaraId}`, roleKey: 'dep-federal' })),
    ...(senators || []).map((s) => ({ ...s, id: `senado-${s.senadoId}`, roleKey: 'senador' })),
  ];
  const direct = pool.find((p) => p.id === wanted);
  if (direct) return direct;

  const uf = wanted.slice(0, 2).toUpperCase();
  if (/^[A-Z]{2}$/.test(uf)) {
    try {
      const rows = await allStateDeputies(uf);
      const row = rows.find((p) => p.id === wanted);
      if (row) return { ...row, uf: row.state || uf, roleKey: 'dep-estadual' };
    } catch {
      return null;
    }
  }
  for (const court of COURT_SECTIONS) {
    try {
      const data = await loadCourt(court.key);
      const row = (data.ministros || []).find((m) => m.id === wanted);
      if (row) return row;
    } catch {
      // segue para o próximo órgão
    }
  }
  return null;
}
