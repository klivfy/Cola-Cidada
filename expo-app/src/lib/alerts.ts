// Alertas: o que mudou no Congresso desde a última verificação, calculado no aparelho a partir das APIs públicas.
// Mesma lógica do PWA (src/alerts.js).
import { deputyExpenses, deputyPropositions, type Expense } from './api';
import { senatorCeaps, type Ceaps } from './ceaps';
import { formatDate } from './mandate';
import { ORCAMENTO, competencia, orcamentoDe, type OrcamentoUniao } from './orcamento';
import { competenciaEntes, ORCAMENTO_ENTES, type OrcamentoEntes } from './orcamento-entes';
import { loadCamaraComparison, loadSenateVotings, mapLimit, votingLabel } from './votes';
import type { Alert, CamaraVoting, Politician, Prefs, Proposition, SenateVoting } from './types';

export const EXPENSE_THRESHOLD = 5000;
const CEAPS_WINDOW_DAYS = 90;

const brl = (v: number) => `R$ ${v.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
const short = (s: string | undefined, n = 140) => (s && s.length > n ? `${s.slice(0, n - 1)}…` : (s ?? ''));
const day = (iso: string) => formatDate(String(iso).slice(0, 10));

/** Preferências antigas não têm `plenario`: ausente conta como ligado. */
export const prefOn = (prefs: Partial<Prefs> | undefined, k: keyof Prefs) => prefs?.[k] !== false;

export interface Sources {
  camara: (p: Politician[], limit: number) => Promise<CamaraVoting[]>;
  senado: (p: Politician[], limit: number) => Promise<SenateVoting[]>;
  expenses: (camaraId: number, limit: number) => Promise<Expense[]>;
  bills: (camaraId: number, limit: number) => Promise<Proposition[]>;
  /** resumo da cota do senador (CEAPS); `null` se não há registro */
  ceaps: (senadoId: number) => Ceaps | null;
  /** resumos de orçamento embutidos no app (União e estados); trocados nos testes */
  orcamento?: () => { uniao: OrcamentoUniao; entes: OrcamentoEntes };
}

const REAL: Sources = { camara: loadCamaraComparison, senado: loadSenateVotings, expenses: deputyExpenses, bills: deputyPropositions, ceaps: senatorCeaps, orcamento: () => ({ uniao: ORCAMENTO, entes: ORCAMENTO_ENTES }) };

export async function collectAlerts(
  { politicians, prefs, domicilio = '' }: { politicians: Politician[]; prefs: Partial<Prefs>; domicilio?: string },
  src: Sources = REAL
): Promise<{ alerts: Alert[]; failures: string[] }> {
  const deputies = politicians.filter((p) => p.camaraId);
  const senators = politicians.filter((p) => p.senadoId);
  const wantPlenary = prefOn(prefs, 'plenario');
  const wantVotes = prefOn(prefs, 'rollcall') && deputies.length + senators.length > 0;
  const out: Alert[] = [];
  const failures: string[] = [];

  if (wantPlenary || wantVotes) {
    const [cam, sen] = await Promise.allSettled([src.camara(politicians, 10), src.senado(politicians, 10)]);
    if (cam.status === 'fulfilled') {
      cam.value.forEach((v, i) => {
        const ts = v.data || new Date().toISOString();
        if (wantPlenary && i < 6) out.push({ id: `plen-camara:${v.id}`, ts, kind: 'plenario', text: `Câmara — ${short(votingLabel(v))}` });
        if (wantVotes)
          for (const d of deputies) {
            const vote = v.byPol[d.id];
            if (vote)
              out.push({
                id: `camara:${v.id}:${d.id}`, ts, kind: 'votacao', politicianId: d.id,
                text: `${d.name} (${d.party}/${d.uf}) votou ${vote.toUpperCase()} na Câmara — ${short(votingLabel(v))}`,
              });
          }
      });
    } else failures.push('Câmara');
    if (sen.status === 'fulfilled') {
      sen.value.forEach((v, i) => {
        const ts = v.date || new Date().toISOString();
        if (wantPlenary && i < 6) {
          const placar = v.secret ? 'votação secreta' : `Sim ${v.yes}, Não ${v.no}`;
          out.push({ id: `plen-senado:${v.key}`, ts, kind: 'plenario', text: `Senado — ${v.matter}${v.round ? ` (${v.round})` : ''}: ${v.result || 'votado'} (${placar}). ${short(v.summary, 110)}` });
        }
        if (wantVotes)
          for (const s of senators) {
            const vote = v.bySenator[s.id];
            if (vote)
              out.push({
                id: `senado:${v.key}:${s.id}`, ts, kind: 'votacao', politicianId: s.id,
                text: `${s.name} (${s.party}/${s.uf}) votou ${vote.toUpperCase()} no Senado — ${v.matter}${v.round ? ` (${v.round})` : ''}: ${short(v.summary, 90)}`,
              });
          }
      });
    } else failures.push('Senado');
  }

  // Projetos só existem na API da Câmara (deputados federais); gastos dos deputados também (os dos senadores vêm do resumo, abaixo).
  if (deputies.length && (prefOn(prefs, 'expenses') || prefOn(prefs, 'bills'))) {
    await mapLimit(deputies, 3, async (d) => {
      const camaraId = d.camaraId!;
      if (prefOn(prefs, 'expenses')) {
        try {
          for (const e of await src.expenses(camaraId, 30)) {
            if (!(e.value >= EXPENSE_THRESHOLD)) continue;
            out.push({
              id: `ceap:${camaraId}:${e.docNumber ?? ''}:${e.date}:${e.value}`, ts: e.date || new Date().toISOString(), kind: 'gasto',
              politicianId: d.id, url: e.receiptUrl || undefined,
              text: `${d.name} (${d.party}/${d.uf}) usou ${brl(e.value)} da cota parlamentar${e.date ? ` em ${day(e.date)}` : ''} — ${e.type}${e.supplier ? `, ${e.supplier}` : ''}`,
            });
          }
        } catch {
          failures.push(`gastos de ${d.name}`);
        }
      }
      if (prefOn(prefs, 'bills')) {
        try {
          for (const p of await src.bills(camaraId, 5)) {
            out.push({
              id: `prop:${p.id}:${camaraId}`, ts: p.date || new Date().toISOString(), kind: 'proposicao', politicianId: d.id, url: p.url,
              text: `${d.name} (${d.party}/${d.uf}) é autor(a) do ${p.type} ${p.number}/${p.year} — ${short(p.summary, 120)}`,
            });
          }
        } catch {
          failures.push(`projetos de ${d.name}`);
        }
      }
    });
  }

  // Cota dos senadores: o resumo traz as despesas grandes mais recentes.
  if (senators.length && prefOn(prefs, 'expenses')) {
    const since = new Date(Date.now() - CEAPS_WINDOW_DAYS * 864e5).toISOString().slice(0, 10);
    for (const s of senators) {
      for (const e of src.ceaps(s.senadoId!)?.grandes ?? []) {
        if (e.data < since || !(e.valor >= EXPENSE_THRESHOLD)) continue;
        out.push({
          id: `ceaps:${s.senadoId}:${e.id}`, ts: e.data, kind: 'gasto', politicianId: s.id,
          text: `${s.name} (${s.party}/${s.uf}) usou ${brl(e.valor)} da cota parlamentar em ${day(e.data)} — ${e.tipo}${e.fornecedor ? `, ${e.fornecedor}` : ''}`,
        });
      }
    }
  }

  // Orçamento: avisa quando há dados novos do órgão de quem a pessoa acompanha (Câmara, Senado) e do estado do domicílio.
  // O id leva a competência: cada atualização avisa uma vez. Nunca avisa por execução alta ou baixa.
  const orgaos = ([deputies.length ? ['camara', 'da Câmara dos Deputados'] : null, senators.length ? ['senado', 'do Senado Federal'] : null].filter(Boolean)) as [string, string][];
  const orc = src.orcamento ?? REAL.orcamento!;
  if (prefOn(prefs, 'orcamento') && (orgaos.length || domicilio)) {
    try {
      const { uniao, entes } = orc();
      for (const [chave, nome] of orgaos) {
        if (!orcamentoDe(chave, uniao)) continue;
        out.push({ id: `orc:${chave}:${uniao.atualizadoEm}`, ts: uniao.atualizadoEm, kind: 'orcamento', text: `Dados novos do orçamento ${nome}: ${competencia(uniao)}. Veja em Contas, no cartão do órgão.` });
      }
      const e = domicilio ? entes.entes.find((x) => x.chave === domicilio && x.poderes) : null;
      if (e) out.push({ id: `orc-uf:${domicilio}:${entes.competencia}`, ts: entes.geradoEm, kind: 'orcamento', text: `Dados novos do orçamento por Poder de ${e.nome}: ${competenciaEntes(entes)}. Veja em Gastos por Poder, na aba Orçamento.` });
    } catch {
      failures.push('orçamento');
    }
  }

  out.sort((a, b) => String(b.ts).localeCompare(String(a.ts)));
  return { alerts: out, failures };
}
