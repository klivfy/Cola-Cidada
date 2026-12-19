// Resume as execuções do Lighthouse em uma tabela de medianas: node scripts/lighthouse-resumo.mjs <pasta> <perfil>
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const [dir, perfil = ''] = process.argv.slice(2);
if (!dir) {
  console.error('uso: node scripts/lighthouse-resumo.mjs <pasta> <perfil>');
  process.exit(1);
}

const runs = readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')));

const mediana = (valores) => {
  const ordenados = valores.filter((v) => typeof v === 'number').sort((a, b) => a - b);
  return ordenados.length ? ordenados[Math.floor(ordenados.length / 2)] : null;
};
const audit = (id) => mediana(runs.map((r) => r.audits?.[id]?.numericValue));
const nota = (id) => {
  const m = mediana(runs.map((r) => r.categories?.[id]?.score));
  return m == null ? null : m * 100;
};
const fmt = (v, un, casas = 0) => (v == null ? 'n/d' : `${v.toFixed(casas)} ${un}`.trim());

console.log(`### Lighthouse ${perfil} (mediana de ${runs.length} execuções)\n`);
console.log('| Métrica | Valor |\n|---|---|');
console.log(`| Desempenho | ${fmt(nota('performance'), '/100')} |`);
console.log(`| Acessibilidade | ${fmt(nota('accessibility'), '/100')} |`);
console.log(`| Boas práticas | ${fmt(nota('best-practices'), '/100')} |`);
console.log(`| FCP | ${fmt(audit('first-contentful-paint'), 'ms')} |`);
console.log(`| LCP | ${fmt(audit('largest-contentful-paint'), 'ms')} |`);
console.log(`| TBT | ${fmt(audit('total-blocking-time'), 'ms')} |`);
console.log(`| CLS | ${fmt(audit('cumulative-layout-shift'), '', 3)} |`);
console.log(`| Peso transferido | ${fmt(audit('total-byte-weight') == null ? null : audit('total-byte-weight') / 1024, 'KiB')} |`);
