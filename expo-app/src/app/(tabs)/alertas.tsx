import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Linking, Pressable, StyleSheet, Switch, TextInput, View } from 'react-native';

import { SavedQueries } from '@/components/saved-queries';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { useSnackbar } from '@/components/ui/snackbar';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { collectAlerts, EXPENSE_THRESHOLD, prefOn } from '@/lib/alerts';
import { disableNotifications, enableNotifications, notificationsSupported } from '@/lib/notifications';
import { useStore } from '@/lib/store';
import type { Alert, AlertKind, Prefs } from '@/lib/types';
import { KIND_LABELS, summarizeSince } from '@/lib/visit';
import { alertMatches } from '@/lib/queries';

const KINDS: Record<AlertKind, { label: string; link?: string }> = {
  plenario: { label: 'Plenário' },
  votacao: { label: 'Voto de quem acompanho' },
  gasto: { label: 'Gasto da cota', link: 'Ver nota fiscal' },
  proposicao: { label: 'Projeto de lei', link: 'Ver tramitação' },
  orcamento: { label: 'Orçamento' },
};
// alertas gravados antes desta versão não têm tipo: eram todos votos de quem a pessoa acompanha
const kindOf = (a: Alert): AlertKind => (a.kind && KINDS[a.kind] ? a.kind : 'votacao');
const fmtDate = (d: string | number) => String(typeof d === 'number' ? new Date(d).toISOString() : d).slice(0, 10).split('-').reverse().join('/');

const money = EXPENSE_THRESHOLD.toLocaleString('pt-BR');
const TOGGLES: { key: keyof Prefs; title: string; hint: string }[] = [
  { key: 'plenario', title: 'Votações do Plenário', hint: 'Novas votações nominais na Câmara e no Senado, para qualquer pessoa, sem acompanhar ninguém.' },
  { key: 'rollcall', title: 'Votos de quem você acompanha', hint: 'Como cada deputado ou senador que você acompanha votou nessas votações.' },
  { key: 'expenses', title: `Gastos da cota acima de R$ ${money}`, hint: 'Despesas grandes da cota parlamentar dos deputados federais (CEAP) e dos senadores (CEAPS) que você acompanha.' },
  { key: 'bills', title: 'Projetos de lei apresentados', hint: 'PLs e PECs de autoria dos deputados federais que você acompanha.' },
  { key: 'orcamento', title: 'Orçamento atualizado', hint: 'Dados novos do orçamento da Câmara e do Senado (se você acompanha deputados ou senadores) e do estado do seu domicílio. Não avisa por execução alta ou baixa.' },
];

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

export default function AlertasScreen() {
  const router = useRouter();
  const theme = useTheme();
  const snackbar = useSnackbar();
  const { state, addAlerts, setPref, previousVisit, feedEvents, toggleSaved, removeSaved } = useStore();
  const [text, setText] = useState('');
  const [person, setPerson] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const since = useMemo(
    () => summarizeSince(state.alerts, previousVisit, state.politicians, feedEvents),
    [state.alerts, state.politicians, previousVisit, feedEvents]
  );
  const [checking, setChecking] = useState(false);
  const [filter, setFilter] = useState<'all' | AlertKind>('all');
  const filters = { kind: filter, text, person, from, to };
  const card = [styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.border }];

  const counts = (Object.keys(KINDS) as AlertKind[]).reduce((acc, k) => ({ ...acc, [k]: state.alerts.filter((a) => kindOf(a) === k).length }), {} as Record<AlertKind, number>);
  const shown = state.alerts.filter((a) => alertMatches(a, filters));

  const check = async () => {
    setChecking(true);
    try {
      const { alerts, failures } = await collectAlerts({ politicians: state.politicians, prefs: state.prefs, domicilio: (state.domicile?.state || '').toUpperCase() });
      const count = addAlerts(alerts);
      const found = count > 0 ? `${count} ${count === 1 ? 'alerta novo' : 'alertas novos'}.` : 'Nada novo desde a última verificação.';
      // um aviso só: o seguinte apagaria o anterior antes de ser lido
      snackbar.show(failures.length ? `${found} Não foi possível consultar: ${failures.join(', ')}.` : found);
    } catch {
      snackbar.show('Erro temporário ao consultar as bases de dados abertas.');
    }
    setChecking(false);
  };

  const toggleNotify = async (on: boolean) => {
    if (!on) {
      setPref('notify', false);
      await disableNotifications().catch(() => {});
      return;
    }
    try {
      const result = await enableNotifications();
      setPref('notify', result === 'on');
      if (result === 'denied') snackbar.show('Sem permissão para avisar. Libere as notificações nos ajustes do aparelho.');
      else if (result === 'on') snackbar.show('Avisos ligados. Só o que for novo daqui em diante vai avisar.');
    } catch {
      setPref('notify', false);
      snackbar.show('Não foi possível ligar os avisos agora.');
    }
  };

  return (
    <Screen title="Central de Alertas" subtitle="Novas votações do Congresso e, se você acompanha alguém, os votos, gastos e projetos dessas pessoas. A consulta acontece quando você toca em “Verificar agora”.">
      <Button label={checking ? 'Consultando o Congresso…' : 'Verificar agora'} disabled={checking} onPress={check} />

      {since ? (
        <View style={card} accessibilityLabel="Desde sua última visita">
          <ThemedText type="smallBold" accessibilityRole="header">
            Desde sua última visita ({fmtDate(since.since)})
          </ThemedText>
          {since.total ? (
            <>
              <ThemedText type="small">
                {since.total} {since.total === 1 ? 'novidade' : 'novidades'}:{' '}
                {(Object.keys(since.byKind) as AlertKind[]).map((k) => `${since.byKind[k]} ${KIND_LABELS[k]}`).join(', ')}.
              </ThemedText>
              {since.byPerson.length ? (
                <ThemedText type="small" themeColor="textSecondary">
                  Por pessoa: {since.byPerson.map((x) => `${x.name} (${x.count})`).join(', ')}.
                </ThemedText>
              ) : null}
            </>
          ) : (
            <ThemedText type="small" themeColor="textSecondary">Nenhuma novidade registrada desde então.</ThemedText>
          )}
          <ThemedText type="small" themeColor="textSecondary">
            Conta os alertas já verificados neste aparelho e as votações que o Comparador mostrou e que ainda não viraram alerta. O app não consulta o Congresso sozinho. Toque em “Verificar agora” para buscar novidades.
          </ThemedText>
        </View>
      ) : null}

      <View style={styles.chips} accessibilityLabel="Filtrar alertas">
        <Chip label={`Todos (${state.alerts.length})`} on={filter === 'all'} onPress={() => setFilter('all')} />
        {(Object.keys(KINDS) as AlertKind[]).map((k) => (
          <Chip key={k} label={`${KINDS[k].label} (${counts[k]})`} on={filter === k} onPress={() => setFilter(k)} />
        ))}
      </View>

      <TextInput
        value={text}
        onChangeText={setText}
        placeholder="Buscar no texto do alerta"
        placeholderTextColor={theme.textSecondary}
        accessibilityLabel="Buscar no texto do alerta"
        style={[styles.input, { color: theme.text, borderColor: theme.border, backgroundColor: theme.backgroundElement }]}
      />
      {state.politicians.length ? (
        <View style={styles.chips} accessibilityLabel="Filtrar por pessoa">
          <Chip label="Todas as pessoas" on={!person} onPress={() => setPerson('')} />
          {state.politicians.map((p) => (
            <Chip key={p.id} label={p.name} on={person === p.id} onPress={() => setPerson(p.id)} />
          ))}
        </View>
      ) : null}
      <View style={styles.row}>
        <TextInput
          value={from}
          onChangeText={setFrom}
          placeholder="De"
          placeholderTextColor={theme.textSecondary}
          accessibilityLabel="Alertas a partir de"
          autoCapitalize="none"
          style={[styles.input, styles.flex, { color: theme.text, borderColor: theme.border, backgroundColor: theme.backgroundElement }]}
        />
        <TextInput
          value={to}
          onChangeText={setTo}
          placeholder="Até"
          placeholderTextColor={theme.textSecondary}
          accessibilityLabel="Alertas até"
          autoCapitalize="none"
          style={[styles.input, styles.flex, { color: theme.text, borderColor: theme.border, backgroundColor: theme.backgroundElement }]}
        />
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        Datas no formato AAAA-MM-DD. O histórico guarda os 200 alertas mais recentes neste aparelho. Os mais antigos saem quando chegam novos.
      </ThemedText>
      <SavedQueries
        scope=""
        read={() => filters}
        apply={(f) => {
          const kind = f.kind;
          setFilter(kind === 'plenario' || kind === 'votacao' || kind === 'gasto' || kind === 'proposicao' ? kind : 'all');
          setText(f.text || '');
          setPerson(f.person || '');
          setFrom(f.from || '');
          setTo(f.to || '');
        }}
      />

      {!state.alerts.length ? (
        <View style={card}>
          <ThemedText type="smallBold" accessibilityRole="header">
            Nenhum alerta ainda
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Toque em “Verificar agora” para ver as votações recentes do Plenário. Para receber também votos, gastos e projetos de alguém, acompanhe essa pessoa pelo perfil no Painel público.
          </ThemedText>
          <Button label="Abrir o Painel público" variant="secondary" onPress={() => router.navigate('/')} />
        </View>
      ) : !shown.length ? (
        <ThemedText type="small" themeColor="textSecondary" accessibilityLiveRegion="polite">
          Nenhum alerta com esses filtros.
        </ThemedText>
      ) : (
        shown.map((a) => {
          const k = KINDS[kindOf(a)];
          return (
            <View key={a.id} style={card}>
              <View style={styles.row}>
                <ThemedText type="smallBold" style={{ color: theme.primary }}>
                  {k.label}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {fmtDate(a.ts)}
                </ThemedText>
              </View>
              <ThemedText type="small">{a.text}</ThemedText>
              {a.url && k.link ? <Button label={k.link} variant="secondary" onPress={() => Linking.openURL(a.url!)} /> : null}
              <Button
                label={state.saved.some((r) => r.id === `alerta:${a.id}`) ? 'Guardado' : 'Guardar para ler depois'}
                variant="secondary"
                accessibilityLabel={`${state.saved.some((r) => r.id === `alerta:${a.id}`) ? 'Remover dos guardados' : 'Guardar para ler depois'}: ${a.text.slice(0, 80)}`}
                onPress={() => toggleSaved({ id: `alerta:${a.id}`, kind: 'alerta', title: a.text, url: a.url ?? null, source: k.label })}
              />
            </View>
          );
        })
      )}

      <View style={card}>
        <ThemedText type="smallBold" accessibilityRole="header">
          Guardados para ler depois
        </ThemedText>
        {!state.saved.length ? (
          <ThemedText type="small" themeColor="textSecondary">
            Nada guardado ainda. Toque em “Guardar para ler depois” em um alerta, em uma votação da Câmara ou em um contrato. Os registros ficam só neste aparelho e entram no backup.
          </ThemedText>
        ) : (
          state.saved.map((r) => (
            <View key={r.id} style={styles.savedRow}>
              <ThemedText type="small">{r.title}</ThemedText>
              {r.source ? (
                <ThemedText type="small" themeColor="textSecondary">
                  Fonte: {r.source}
                </ThemedText>
              ) : null}
              {r.url ? <Button label="Abrir fonte" variant="secondary" onPress={() => Linking.openURL(r.url!)} /> : null}
              <Button label="Remover" variant="secondary" accessibilityLabel={`Remover dos guardados: ${r.title.slice(0, 80)}`} onPress={() => removeSaved(r.id)} />
            </View>
          ))
        )}
      </View>

      <View style={card}>
        <ThemedText type="smallBold" accessibilityRole="header">
          Avisos no aparelho
        </ThemedText>
        <View style={styles.toggle}>
          <View style={styles.flex}>
            <ThemedText type="smallBold">Avisar quando houver alerta novo</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {notificationsSupported
                ? 'Desligado por padrão. O aparelho confere as bases públicas de tempos em tempos e avisa aqui mesmo: nada é enviado a servidor. O sistema decide quando conferir (no mínimo a cada 15 minutos, sem horário garantido), então o aviso pode atrasar.'
                : 'Disponível só no aplicativo para Android e iOS.'}
            </ThemedText>
          </View>
          <Switch
            value={state.prefs.notify === true}
            disabled={!notificationsSupported}
            onValueChange={toggleNotify}
            accessibilityLabel="Avisar quando houver alerta novo"
            trackColor={{ true: theme.primary }}
          />
        </View>
      </View>

      <View style={card}>
        <ThemedText type="smallBold" accessibilityRole="header">
          O que gera alertas
        </ThemedText>
        {TOGGLES.map((t) => (
          <View key={t.key} style={styles.toggle}>
            <View style={styles.flex}>
              <ThemedText type="smallBold">{t.title}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {t.hint}
              </ThemedText>
            </View>
            <Switch
              value={prefOn(state.prefs, t.key)}
              onValueChange={(v) => setPref(t.key, v)}
              accessibilityLabel={t.title}
              trackColor={{ true: theme.primary }}
            />
          </View>
        ))}
        <ThemedText type="small" themeColor="textSecondary">
          Tudo é calculado neste aparelho, a partir das APIs públicas. Projetos só existem para deputados federais; a cota dos senadores vem de um resumo do dado aberto do Senado, atualizado de tempos em tempos.
        </ThemedText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: Spacing.half },
  card: { borderRadius: 16, borderWidth: 1, padding: Spacing.three, gap: Spacing.two },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: { minHeight: 44, paddingHorizontal: Spacing.three, borderRadius: 22, borderWidth: 1, justifyContent: 'center' },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.two },
  savedRow: { gap: Spacing.one, paddingVertical: Spacing.one },
  input: { minHeight: 44, borderRadius: 12, borderWidth: 1, paddingHorizontal: Spacing.three, fontSize: 16 },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, minHeight: 56 },
});
