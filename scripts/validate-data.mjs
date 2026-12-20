// Valida os resumos gerados (ceaps, poderes, emendas, orçamento da União) antes de substituírem os anteriores e avisa quando ficam velhos.
// Uso: node scripts/validate-data.mjs [--prev-ref=HEAD] [--max-age-days=45]
//   --prev-ref   compara cada arquivo do disco com a versão desse commit (quedas bruscas de cobertura reprovam)
//   --max-age-days   reprova arquivos cuja geração (geradoEm) é mais antiga que N dias
// Saída: código 1 se houver qualquer problema; os problemas são listados por arquivo.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const DAY = 86_400_000;
/** Cada resumo pode perder até 20% das entradas entre duas gerações; mais que isso indica download incompleto. */
export const MAX_DROP = 0.2;

export const DATASETS = {
  ceaps: { path: 'src/data/ceaps.json', minSenadores: 60 },
  poderes: { path: 'src/data/poderes.json', minEntes: 50 },
  emendas: { path: 'src/data/emendas.json', minAutores: 300, minCidades: 30 },
  deputados: { path: 'src/data/deputados.json', minDeputados: 500 },
  senadores: { path: 'src/data/senadores.json', minSenadores: 70 },
  orcamento: { path: 'src/data/orcamento-uniao.json', minOrgaos: 10 },
};

/** Valores acumulados no ano não caem de uma geração para outra; acima disto é estorno grande ou consulta errada. */
export const MAX_RECUO_ORCAMENTO = 0.05;
/** Folga para arredondamento entre os estágios da despesa (pago ≤ liquidado ≤ empenhado ≤ dotação atualizada). */
const FOLGA = 1.001;

const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
const count = (o) => (Array.isArray(o) ? o.length : o && typeof o === 'object' ? Object.keys(o).length : 0);

function checkDrop(issues, label, next, prev) {
  if (prev == null || !prev) return;
  if (next < prev * (1 - MAX_DROP)) issues.push(`${label}: caiu de ${prev} para ${next} (mais de ${MAX_DROP * 100}%)`);
}

/**
 * @param {'ceaps'|'poderes'|'emendas'|'deputados'|'senadores'|'orcamento'} name
 * @param {any} next conteúdo gerado
 * @param {any} [prev] versão anterior (opcional)
 * @param {{ today?: string, maxAgeDays?: number }} [opts]
 * @returns {string[]} problemas encontrados
 */
export function validateDataset(name, next, prev, { today = new Date().toISOString().slice(0, 10), maxAgeDays } = {}) {
  const rule = DATASETS[name];
  const issues = [];
  if (!next || typeof next !== 'object') return ['conteúdo ausente ou não é um objeto'];
  if (!isDate(next.geradoEm)) issues.push('geradoEm ausente ou inválido');
  else {
    if (next.geradoEm > today) issues.push(`geradoEm (${next.geradoEm}) está no futuro`);
    const age = (Date.parse(today) - Date.parse(next.geradoEm)) / DAY;
    if (maxAgeDays != null && age > maxAgeDays) issues.push(`dados gerados há ${Math.floor(age)} dias (limite ${maxAgeDays})`);
  }
  if (!next.fonte) issues.push('fonte ausente');

  if (name === 'ceaps') {
    const n = count(next.senadores);
    if (n < rule.minSenadores) issues.push(`só ${n} senadores (mínimo ${rule.minSenadores})`);
    if (!Array.isArray(next.anos) || !next.anos.length) issues.push('anos vazio');
    if (!isDate(next.ultimaDespesa)) issues.push('ultimaDespesa ausente');
    else if (isDate(next.geradoEm) && next.ultimaDespesa > next.geradoEm) issues.push('ultimaDespesa posterior à geração');
    else if (isDate(next.geradoEm) && (Date.parse(next.geradoEm) - Date.parse(next.ultimaDespesa)) / DAY > 120) issues.push('última despesa tem mais de 120 dias: fonte parada?');
    const vazios = Object.entries(next.senadores || {}).filter(([, s]) => !s?.nome || !count(s.anos));
    if (vazios.length > n * 0.1) issues.push(`${vazios.length} senadores sem nome ou sem anos`);
    checkDrop(issues, 'senadores', n, count(prev?.senadores));
  } else if (name === 'poderes') {
    const n = count(next.entes);
    if (n < rule.minEntes) issues.push(`só ${n} entes (mínimo ${rule.minEntes})`);
    const ruins = (next.entes || []).filter((e) => !e?.chave || !e?.nome || !e?.poderes || !count(e.poderes));
    if (ruins.length) issues.push(`${ruins.length} entes sem chave, nome ou poderes`);
    checkDrop(issues, 'entes', n, count(prev?.entes));
  } else if (name === 'emendas') {
    const autores = count(next.autores);
    const cidades = count(next.cidades);
    if (autores < rule.minAutores) issues.push(`só ${autores} autores (mínimo ${rule.minAutores})`);
    if (cidades < rule.minCidades) issues.push(`só ${cidades} cidades (mínimo ${rule.minCidades})`);
    for (const ano of Object.keys(prev?.anos || {})) if (!next.anos?.[ano]) issues.push(`ano ${ano} sumiu do resumo`);
    checkDrop(issues, 'autores', autores, count(prev?.autores));
    checkDrop(issues, 'cidades', cidades, count(prev?.cidades));
  } else if (name === 'deputados') {
    const n = count(next.deputados);
    if (n < rule.minDeputados) issues.push(`só ${n} deputados (mínimo ${rule.minDeputados})`);
    const ruins = (next.deputados || []).filter((d) => !d?.camaraId || !d?.name || !d?.uf);
    if (ruins.length) issues.push(`${ruins.length} deputados sem id, nome ou UF`);
    checkDrop(issues, 'deputados', n, count(prev?.deputados));
  } else if (name === 'senadores') {
    const n = count(next.senadores);
    if (n < rule.minSenadores) issues.push(`só ${n} senadores (mínimo ${rule.minSenadores})`);
    const ruins = (next.senadores || []).filter((s) => !s?.senadoId || !s?.name || !s?.uf);
    if (ruins.length) issues.push(`${ruins.length} senadores sem id, nome ou UF`);
    checkDrop(issues, 'senadores', n, count(prev?.senadores));
  } else if (name === 'orcamento') {
    validateOrcamento(issues, next, prev, rule);
  }
  return issues;
}

function validateOrcamento(issues, next, prev, rule) {
  const orgaos = Array.isArray(next.orgaos) ? next.orgaos : [];
  if (orgaos.length < rule.minOrgaos) issues.push(`só ${orgaos.length} órgãos (mínimo ${rule.minOrgaos})`);
  if (!Number.isInteger(next.ano)) issues.push('ano ausente');
  if (!isDate(next.atualizadoEm)) issues.push('atualizadoEm ausente ou inválido');
  else {
    if (Number.isInteger(next.ano) && Number(next.atualizadoEm.slice(0, 4)) < next.ano) issues.push(`atualizadoEm (${next.atualizadoEm}) é anterior ao ano ${next.ano}`);
    if (isDate(next.geradoEm) && next.atualizadoEm > next.geradoEm) issues.push('atualizadoEm posterior à geração');
  }
  if (!next.fonte?.url || !next.fonte?.nome) issues.push('fonte sem nome ou endereço');
  const chaves = new Set();
  for (const o of orgaos) {
    const nome = o?.nome || o?.chave || '?';
    if (!o?.chave || !o?.orgao || !o?.nome || !['E', 'L', 'J'].includes(o?.poder)) issues.push(`${nome}: sem chave, código, nome ou Poder`);
    if (chaves.has(o?.chave)) issues.push(`${nome}: chave repetida`);
    chaves.add(o?.chave);
    const v = o?.valores || {};
    // null é "não informado pela fonte"; zero e número negativo na dotação do cartão indicam consulta quebrada
    if (!(v.dotacaoAtualizada > 0)) issues.push(`${nome}: sem dotação atualizada`);
    for (const c of ['dotacaoInicial', 'empenhado', 'liquidado', 'pago']) {
      if (v[c] != null && (typeof v[c] !== 'number' || v[c] < 0)) issues.push(`${nome}: ${c} inválido`);
    }
    if (v.pago != null && v.liquidado != null && v.pago > v.liquidado * FOLGA) issues.push(`${nome}: pago maior que liquidado`);
    if (v.liquidado != null && v.empenhado != null && v.liquidado > v.empenhado * FOLGA) issues.push(`${nome}: liquidado maior que empenhado`);
    if (v.empenhado != null && v.dotacaoAtualizada > 0 && v.empenhado > v.dotacaoAtualizada * FOLGA) issues.push(`${nome}: empenhado maior que a dotação atualizada`);
    const antes = prev?.ano === next.ano ? (prev.orgaos || []).find((p) => p.chave === o?.chave)?.valores : null;
    for (const c of ['empenhado', 'pago']) {
      if (antes?.[c] > 0 && v[c] != null && v[c] < antes[c] * (1 - MAX_RECUO_ORCAMENTO)) {
        issues.push(`${nome}: ${c} caiu de ${antes[c]} para ${v[c]} no mesmo ano`);
      }
    }
  }
  if (prev && Number.isInteger(prev.ano) && Number.isInteger(next.ano) && next.ano < prev.ano) issues.push(`ano voltou de ${prev.ano} para ${next.ano}`);
  for (const p of prev?.orgaos || []) if (p?.chave && !chaves.has(p.chave)) issues.push(`${p.nome || p.chave} sumiu do resumo`);
}

function readPrev(ref, path) {
  try {
    return JSON.parse(execFileSync('git', ['show', `${ref}:${path}`], { cwd: root, encoding: 'utf8', maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'ignore'] }));
  } catch {
    return null;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1];
  const prevRef = arg('prev-ref');
  const maxAgeDays = arg('max-age-days') ? Number(arg('max-age-days')) : undefined;
  let failed = false;
  for (const [name, { path }] of Object.entries(DATASETS)) {
    const next = JSON.parse(readFileSync(join(root, path), 'utf8'));
    const issues = validateDataset(name, next, prevRef ? readPrev(prevRef, path) : null, { maxAgeDays });
    console.log(`${issues.length ? '✘' : '✔'} ${path} (geradoEm ${next.geradoEm})`);
    for (const i of issues) console.log(`    - ${i}`);
    if (issues.length) failed = true;
  }
  if (failed) process.exit(1);
}
