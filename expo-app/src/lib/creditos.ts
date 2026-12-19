// Créditos das imagens do app: de onde vem cada foto e bandeira, e a licença de quem exige crédito. Lógica do PWA.
import stf from '@/data/stf.json';
import stj from '@/data/stj.json';
import tst from '@/data/tst.json';
import tse from '@/data/tse.json';
import stm from '@/data/stm.json';
import cnj from '@/data/cnj.json';
import symbols from '@/data/simbolos.json';

export interface Credit {
  titulo: string;
  texto: string;
  url: string;
}

const files = (obj: Record<string, any>): Credit[] =>
  Object.values(obj).map((v) => ({ titulo: `${v.sigla} — ${v.nome}`, texto: `${v.autor || 'autoria não informada'} · ${v.licenca}`, url: v.pagina }));

const fromCourt = (doc: any): Credit[] =>
  (doc?.ministros || [])
    .filter((m: any) => m.fotoCredito)
    .map((m: any) => ({ titulo: m.name, texto: `${m.fotoCredito.autor} · ${m.fotoCredito.licenca}`, url: m.fotoCredito.url }));

export function credits() {
  return {
    stf: fromCourt(stf),
    stj: fromCourt(stj),
    tst: fromCourt(tst),
    tse: fromCourt(tse),
    stm: fromCourt(stm),
    cnj: fromCourt(cnj),
    /** @deprecated use credits().stf */
    ministros: fromCourt(stf),
    partidos: files(symbols.PARTIDOS),
    estados: files(symbols.BANDEIRAS),
  };
}
