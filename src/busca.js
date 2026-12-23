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

function matches(person, q) {
  return [person.name, person.fullName, person.party, person.uf, person.state, person.city, person.role, person.house]
    .some((v) => fold(v).includes(q));
}

export async function searchAll(query, { uf = '' } = {}) {
  const q = fold(query).trim();
  if (q.length < 2) return [];
  const out = [];
  const push = (list, tipo, fonte) => {
    for (const person of list || []) if (matches(person, q)) out.push(hit(person, tipo, fonte));
  };

  const [exec, deputies, senators, polos] = await Promise.all([
    loadExecutive().catch(() => null),
    allDeputies().catch(() => []),
    allSenators().catch(() => []),
    loadPoloMayors().catch(() => []),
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
  const states = await Promise.all(units.map((u) => allStateDeputies(u.uf).catch(() => [])));
  for (const rows of states) push(rows, 'Deputado estadual', 'TSE');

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
        // Tribunal indisponível fica de fora, sem inventar resultado.
      }
    })
  );

  return out.slice(0, 40);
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
