import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { JusticaNumeros } from '@/components/justica-numeros';
import { ThemedText } from '@/components/themed-text';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Screen } from '@/components/ui/screen';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { money, SICONFI_URL } from '@/lib/contas';
import { ufName, UNITS } from '@/lib/directory';
import {
  entesFor, FUNCTIONS, functionRows, kindLabel, PODERES_GERADO_EM, POWERS, rankFunction, rankStates, STATE_LIMITS, status,
  type Ente, type FunctionKey, type PowerData, type PowerKey,
} from '@/lib/poderes';
import { formatDate } from '@/lib/mandate';
import {
  competenciaEntes, composicaoPago, entesOrcamentoDaUf, fracaoDoAnoEntes, ORCAMENTO_ENTES, PODERES_ORC, rankEstadosOrc, resumoPoder, serieDoEnte,
  type EnteOrcamento, type PoderOrc, type ValoresPoder,
} from '@/lib/orcamento-entes';
import { pctTexto } from '@/lib/orcamento';
import { siglaTJ } from '@/lib/justica-numeros';
import { useStore } from '@/lib/store';

const pct = (v: number | null) => (v == null ? 'não informado' : `${v.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`);
const usedPct = (v: number) => `${Math.round(v * 100)}%`;
const share = (v: number) => `${(v * 100).toLocaleString('pt-BR', { maximumFractionDigits: v < 0.1 ? 1 : 0 })}%`;
const period = (p: PowerData) => `12 meses até o ${p.periodo}º quadrimestre de ${p.ano}`;

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={[styles.chip, { backgroundColor: on ? theme.primaryContainer : theme.backgroundElement, borderColor: on ? theme.primary : theme.border }]}>
      <ThemedText type="small" style={{ color: on ? theme.primary : theme.text, fontWeight: on ? '700' : '400' }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

function PowerBlock({ name, p }: { name: string; p: PowerData | null | undefined }) {
  if (!p) {
    return (
      <View style={styles.block}>
        <ThemedText type="smallBold" accessibilityRole="header">{name}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">Sem relatório entregue ao Tesouro nos últimos períodos.</ThemedText>
      </View>
    );
  }
  if (p.nota) {
    return (
      <View style={styles.block}>
        <ThemedText type="smallBold" accessibilityRole="header">{name}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">{p.nota}</ThemedText>
      </View>
    );
  }
  const st = status(p.uso);
  const orgs = p.orgaos.map((o) => o.nome).join(', ') + (p.orgaosTotal > p.orgaos.length ? ` e mais ${p.orgaosTotal - p.orgaos.length}` : '');
  return (
    <View style={styles.block} accessible accessibilityLabel={`${name}: ${money(p.liquida)} com pessoal, ${pct(p.pctRcl)} da receita corrente líquida, ${st.label}${p.uso != null ? `, usa ${usedPct(p.uso)} do limite` : ''}`}>
      <ThemedText type="smallBold">{name} · {st.label}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">{orgs}</ThemedText>
      <ThemedText type="small">
        Pessoal (líquida): <ThemedText type="smallBold">{money(p.liquida)}</ThemedText> · {pct(p.pctRcl)} da receita corrente líquida
      </ThemedText>
      {p.limite != null ? <ThemedText type="small">Limite máximo informado: <ThemedText type="smallBold">{money(p.limite)}</ThemedText></ThemedText> : null}
      {p.uso != null ? <ProgressBar pct={p.uso * 100} label={`${name}: uso do limite`} /> : null}
      <ThemedText type="small" themeColor="textSecondary">
        {p.uso != null ? `Usa ${usedPct(p.uso)} do limite. ` : ''}
        {period(p)}.
      </ThemedText>
    </View>
  );
}

function FunctionBlock({ f }: { f: Ente['funcoes'] }) {
  const rows = functionRows(f);
  if (!f || !rows.length) return <ThemedText type="small" themeColor="textSecondary">Despesa por função: sem declaração anual no Tesouro.</ThemedText>;
  return (
    <View style={styles.block}>
      <ThemedText type="smallBold" accessibilityRole="header">Despesa total por função</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        Gasto liquidado em {f.ano}: {money(f.total)}. Função não é Poder: aposentadorias e outros gastos de cada Poder podem estar em outras funções.
      </ThemedText>
      {rows.map((r) => (
        <View key={r.key} accessible accessibilityLabel={`${r.name}: ${money(r.valor)}, ${share(r.pct)} do total`}>
          <ThemedText type="small">
            <ThemedText type="smallBold">{r.name}</ThemedText> · {money(r.valor)} · {share(r.pct)} do total
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">{r.hint}</ThemedText>
        </View>
      ))}
    </View>
  );
}

function OrcamentoPoder({ nome, nota, p }: { nome: string; nota?: string; p: ValoresPoder }) {
  const r = resumoPoder(p);
  const esperado = fracaoDoAnoEntes();
  const autorizado = p.dotacaoAtualizada;
  return (
    <View
      style={styles.block}
      accessible
      accessibilityLabel={`${nome}: ${autorizado != null ? `autorizado ${money(autorizado)}, ` : ''}empenhado ${money(p.empenhado)}, liquidado ${money(p.liquidado)}, pago ${money(p.pago)}`}>
      <ThemedText type="smallBold">{nome}{nota ? ` (${nota})` : ''}</ThemedText>
      {autorizado != null ? <ThemedText type="small">Autorizado no ano: <ThemedText type="smallBold">{money(autorizado)}</ThemedText></ThemedText> : null}
      <ThemedText type="small">Empenhado: <ThemedText type="smallBold">{money(p.empenhado)}</ThemedText></ThemedText>
      <ThemedText type="small">Liquidado: <ThemedText type="smallBold">{money(p.liquidado)}</ThemedText></ThemedText>
      <ThemedText type="small">Pago: <ThemedText type="smallBold">{money(p.pago)}</ThemedText></ThemedText>
      {r.pagoSobreAutorizado != null ? (
        <>
          <ProgressBar pct={Math.min(100, r.pagoSobreAutorizado * 100)} label={`${nome}: pago sobre o autorizado`} />
          <ThemedText type="small" themeColor="textSecondary">
            Pago: {pctTexto(r.pagoSobreAutorizado)} do autorizado no ano. Até esse mês, {pctTexto(esperado)} do ano já tinha passado.
          </ThemedText>
        </>
      ) : (
        <ThemedText type="small" themeColor="textSecondary">Dotação autorizada não confirmada no relatório bimestral (RREO): só a execução é mostrada.</ThemedText>
      )}
      {composicaoPago(p) ? (
        <ThemedText type="small">
          Do que foi pago: {composicaoPago(p)!.filter((g) => g.valor > 0).map((g) => `${g.nome} ${pctTexto(g.fracao)}`).join(' · ')}
        </ThemedText>
      ) : null}
    </View>
  );
}

function SerieBlock({ e }: { e: EnteOrcamento }) {
  const s = serieDoEnte(e);
  if (!s) return null;
  return (
    <View style={styles.block}>
      <ThemedText type="smallBold" accessibilityRole="header">Pago em anos anteriores (valores nominais)</ThemedText>
      {s.linhas.map((l) => (
        <ThemedText
          key={l.ano}
          type="small"
          accessible
          accessibilityLabel={`${l.ano}: ${s.poderes.map((w, i) => `${w.nome} ${l.valores[i] == null ? 'não informado' : money(l.valores[i]!)}`).join(', ')}`}>
          <ThemedText type="smallBold">{l.ano}</ThemedText> · {s.poderes.map((w, i) => `${w.nome} ${l.valores[i] == null ? 'não informado' : money(l.valores[i]!)}`).join(' · ')}
        </ThemedText>
      ))}
      <ThemedText type="small" themeColor="textSecondary">Sem correção pela inflação. Anos em que a soma dos Poderes não bate com o RREO ficam de fora.</ThemedText>
    </View>
  );
}

function OrcamentoCard({ e }: { e: EnteOrcamento }) {
  const theme = useTheme();
  const city = e.tipo === 'capital' || e.tipo === 'polo';
  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
      <View>
        <ThemedText type="smallBold" accessibilityRole="header">{e.nome}{city && e.uf ? ` — ${e.uf}` : ''}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">{kindLabel(e as unknown as Ente)}</ThemedText>
      </View>
      {e.poderes ? (
        <>
          {PODERES_ORC.filter((w) => e.poderes && w.key in e.poderes).map((w) => (
            <OrcamentoPoder key={w.key} nome={w.nome} nota={w.nota} p={e.poderes![w.key]!} />
          ))}
          {city ? <ThemedText type="small" themeColor="textSecondary">Município não tem Judiciário próprio: a Justiça local é do estado.</ThemedText> : null}
          {e.tipo === 'estado' ? <JusticaNumeros sigla={siglaTJ(e.uf)} comparaCom="o pago do Judiciário acima (Siconfi)" /> : null}
          <SerieBlock e={e} />
        </>
      ) : (
        <ThemedText type="small" themeColor="textSecondary">{e.aviso} Isso não significa gasto zero.</ThemedText>
      )}
    </View>
  );
}

function EnteCard({ e }: { e: Ente }) {
  const theme = useTheme();
  const city = e.tipo === 'capital' || e.tipo === 'polo';
  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
      <View>
        <ThemedText type="smallBold" accessibilityRole="header">{e.nome}{city && e.uf ? ` — ${e.uf}` : ''}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">{kindLabel(e)}</ThemedText>
      </View>
      {POWERS.filter((w) => w.key in e.poderes).map((w) => (
        <PowerBlock key={w.key} name={w.name} p={e.poderes[w.key]} />
      ))}
      {city ? <ThemedText type="small" themeColor="textSecondary">Município não tem Judiciário próprio: a Justiça local é do estado.</ThemedText> : null}
      <FunctionBlock f={e.funcoes} />
    </View>
  );
}

export default function PoderesScreen() {
  const theme = useTheme();
  const { state } = useStore();
  const home = (state.domicile?.state || 'SP').toUpperCase();
  const [tab, setTab] = useState<'estado' | 'orcamento' | 'comparar'>('estado');
  const [uf, setUf] = useState(home);
  const [measure, setMeasure] = useState<string>('p:E');
  const [kind, key] = measure.split(':') as ['p' | 'f' | 'o', string];
  const poder = key as PowerKey;
  const power = POWERS.find((w) => w.key === poder);
  const fn = FUNCTIONS.find((f) => f.key === key);

  return (
    <Screen
      title="Gastos por Poder"
      subtitle="Quanto o Executivo, o Legislativo e o Judiciário gastam com pessoal na União, nos estados, nas capitais e nas duas maiores cidades de cada estado, e quanto do limite da Lei de Responsabilidade Fiscal isso já consome.">
      <View style={styles.row}>
        <Chip label="Por estado e cidades" on={tab === 'estado'} onPress={() => setTab('estado')} />
        <Chip label="Orçamento por Poder" on={tab === 'orcamento'} onPress={() => setTab('orcamento')} />
        <Chip label="Comparar estados" on={tab === 'comparar'} onPress={() => setTab('comparar')} />
      </View>

      {tab === 'estado' || tab === 'orcamento' ? (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel="Estado" contentContainerStyle={styles.chips}>
            {UNITS.map((u) => (
              <Chip key={u.uf} label={u.uf} on={u.uf === uf} onPress={() => setUf(u.uf)} />
            ))}
          </ScrollView>
          {tab === 'orcamento' ? (
            <>
              <ThemedText type="smallBold" accessibilityLiveRegion="polite">Orçamento por Poder em {ufName(uf)}, {competenciaEntes()}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">Valores em reais, sem correção pela inflação.</ThemedText>
              {entesOrcamentoDaUf(uf).map((e) => (
                <OrcamentoCard key={e.chave} e={e} />
              ))}
              <ThemedText type="small" themeColor="textSecondary" onPress={() => Linking.openURL(ORCAMENTO_ENTES.fonte.url)} accessibilityRole="link">
                Fonte: {ORCAMENTO_ENTES.fonte.nome}, dados de {formatDate(ORCAMENTO_ENTES.geradoEm)}. {ORCAMENTO_ENTES.fonte.cobertura} {ORCAMENTO_ENTES.fonte.limitacoes.join(' ')} Toque para abrir o Siconfi.
              </ThemedText>
            </>
          ) : (
            <>
              <ThemedText type="smallBold" accessibilityLiveRegion="polite">A União e, em {ufName(uf)}, o governo, a capital e as duas maiores cidades</ThemedText>
              {entesFor(uf).map((e) => (
                <EnteCard key={e.chave} e={e} />
              ))}
            </>
          )}
        </>
      ) : (
        <>
          <View style={styles.row}>
            {POWERS.map((w) => (
              <Chip key={w.key} label={`${w.name}: pessoal`} on={measure === `p:${w.key}`} onPress={() => setMeasure(`p:${w.key}`)} />
            ))}
            {POWERS.map((w) => (
              <Chip key={`oe${w.key}`} label={`${w.name}: pago/autorizado`} on={measure === `o:exec:${w.key}`} onPress={() => setMeasure(`o:exec:${w.key}`)} />
            ))}
            {POWERS.map((w) => (
              <Chip key={`op${w.key}`} label={`${w.name}: pessoal no pago`} on={measure === `o:pessoal:${w.key}`} onPress={() => setMeasure(`o:pessoal:${w.key}`)} />
            ))}
            {FUNCTIONS.slice(0, 3).map((f) => (
              <Chip key={f.key} label={`${f.name}: total`} on={measure === `f:${f.key}`} onPress={() => setMeasure(`f:${f.key}`)} />
            ))}
          </View>
          {kind === 'o' ? (
            <>
              <ThemedText type="small" themeColor="textSecondary">
                {measure.split(':')[1] === 'exec'
                  ? `Quanto do autorizado para o ${POWERS.find((w) => w.key === measure.split(':')[2])?.name} já foi pago, ${competenciaEntes()}: nesse mês, ${pctTexto(fracaoDoAnoEntes())} do ano já tinha passado. Execução baixa ou alta não indica problema por si só.`
                  : `Que parte do que o ${POWERS.find((w) => w.key === measure.split(':')[2])?.name} pagou foi com pessoal e encargos. Estados classificam inativos e pensionistas de formas diferentes.`}
              </ThemedText>
              {rankEstadosOrc(measure.split(':')[1] as 'exec' | 'pessoal', measure.split(':')[2] as PoderOrc).map(({ ente, p, valor }, i) => (
                <View
                  key={ente.chave}
                  accessible
                  accessibilityLabel={valor != null ? `${i + 1}º ${ente.nome}: ${pctTexto(valor)}, pago ${money(p!.pago)}` : `${ente.nome}: ${p ? 'dotação não confirmada' : ente.aviso || 'sem dados'}`}
                  style={[styles.rankRow, { borderColor: theme.border }]}>
                  <ThemedText type="smallBold" style={styles.flex}>{ente.nome}</ThemedText>
                  <ThemedText type="small">{valor != null ? `${pctTexto(valor)} · pago ${money(p!.pago)}` : p ? 'dotação não confirmada no RREO' : 'sem dados'}</ThemedText>
                </View>
              ))}
            </>
          ) : kind === 'p' && power ? (
            <>
              <ThemedText type="small" themeColor="textSecondary">
                Os 27 estados do que mais para o que menos pesa em {power.name} (despesa líquida com pessoal sobre a receita corrente líquida). O teto da LRF para este Poder nos estados é de {STATE_LIMITS[poder]}% da receita, somando todos os órgãos dele.
              </ThemedText>
              {rankStates(poder).map(({ ente, p }, i) => {
                const st = p ? status(p.uso) : null;
                return (
                  <View
                    key={ente.chave}
                    accessible
                    accessibilityLabel={p ? `${i + 1}º ${ente.nome}: ${money(p.liquida)}, ${pct(p.pctRcl)} da receita, ${st!.label}${p.uso != null ? `, usa ${usedPct(p.uso)} do limite` : ''}` : `${ente.nome}: sem relatório`}
                    style={[styles.rankRow, { borderColor: theme.border }]}>
                    <ThemedText type="smallBold" style={styles.flex}>{ente.nome}</ThemedText>
                    <ThemedText type="small">{p ? `${money(p.liquida)} · ${pct(p.pctRcl)}` : 'sem relatório'}</ThemedText>
                    {p ? <ThemedText type="small" themeColor="textSecondary">{p.uso != null ? `${usedPct(p.uso)} do limite · ` : ''}{st!.label}</ThemedText> : null}
                  </View>
                );
              })}
            </>
          ) : fn ? (
            <>
              <ThemedText type="small" themeColor="textSecondary">
                Os 27 estados pela parcela da despesa total (liquidada, DCA) que vai à função {fn.name} ({fn.hint}). Função não é Poder: aposentadorias e outros gastos de cada Poder podem estar em outras funções.
              </ThemedText>
              {rankFunction(fn.key as FunctionKey).map(({ ente, f, valor, pct: s }, i) => (
                <View
                  key={ente.chave}
                  accessible
                  accessibilityLabel={f ? `${i + 1}º ${ente.nome}: ${money(valor)}, ${share(s!)} da despesa total` : `${ente.nome}: sem declaração`}
                  style={[styles.rankRow, { borderColor: theme.border }]}>
                  <ThemedText type="smallBold" style={styles.flex}>{ente.nome}</ThemedText>
                  <ThemedText type="small">{f ? `${money(valor)} · ${share(s!)} da despesa total` : 'sem declaração'}</ThemedText>
                </View>
              ))}
            </>
          ) : null}
        </>
      )}

      {tab === 'orcamento' || (tab === 'comparar' && measure.startsWith('o:')) ? null : <ThemedText type="small" themeColor="textSecondary" onPress={() => Linking.openURL(SICONFI_URL)} accessibilityRole="link">
        Dados que cada ente entrega ao Tesouro Nacional (Siconfi): Relatório de Gestão Fiscal (RGF, Anexo 01) para o pessoal de cada Poder e Declaração de Contas Anuais (DCA, Anexo I-E) para a despesa por função, consultados em {formatDate(PODERES_GERADO_EM)}. É a despesa líquida com pessoal (ativos, aposentados e pensionistas, descontadas as parcelas que a lei exclui), e não o gasto total do Poder: custeio e investimentos não entram. Cada ente informa o próprio limite; quando ele aparece acima de 100%, é o que consta no relatório entregue. Toque para abrir o Siconfi.
      </ThemedText>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chips: { gap: Spacing.two, paddingVertical: Spacing.half },
  chip: { minHeight: 44, borderRadius: 22, borderWidth: 1, paddingHorizontal: Spacing.three, justifyContent: 'center' },
  card: { borderRadius: 16, borderWidth: 1, padding: Spacing.three, gap: Spacing.three },
  block: { gap: Spacing.one },
  rankRow: { borderBottomWidth: 1, paddingVertical: Spacing.two, gap: Spacing.half },
});
