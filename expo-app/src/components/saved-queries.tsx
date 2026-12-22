import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { QUERIES_LIMIT, queriesFor } from '@/lib/queries';
import { useStore } from '@/lib/store';

/** Consultas salvas de uma tela. `scope` vazio é a Central de Alertas, como na web. */
export function SavedQueries({
  scope,
  read,
  apply,
}: {
  scope: string;
  read: () => Record<string, string>;
  apply: (filters: Record<string, string>) => void;
}) {
  const theme = useTheme();
  const { state, saveQuery, removeQuery } = useStore();
  const list = queriesFor(state.queries, scope);
  const [name, setName] = useState('');
  const [picked, setPicked] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const selected = list.find((q) => q.id === picked) ?? list[0];
  const input = [styles.input, { color: theme.text, borderColor: theme.border, backgroundColor: theme.backgroundElement }];

  return (
    <View style={styles.box} accessibilityLabel="Consultas salvas">
      <ThemedText type="smallBold" accessibilityRole="header">
        Consultas salvas
      </ThemedText>
      {list.length ? (
        <View style={styles.list}>
          {list.map((q) => (
            <Button
              key={q.id}
              label={q.name}
              variant="secondary"
              accessibilityState={{ selected: selected?.id === q.id }}
              onPress={() => setPicked(q.id)}
            />
          ))}
          <View style={styles.row}>
            <Button
              label="Aplicar"
              variant="secondary"
              disabled={!selected}
              onPress={() => {
                if (!selected) return;
                apply(selected.filters);
                setName(selected.name);
                setStatus(`Consulta "${selected.name}" aplicada.`);
              }}
            />
            <Button
              label="Excluir"
              variant="secondary"
              disabled={!selected}
              accessibilityLabel={selected ? `Excluir consulta ${selected.name}` : 'Excluir consulta'}
              onPress={() => {
                if (!selected) return;
                removeQuery(selected.id);
                setPicked(null);
                setStatus(`Consulta "${selected.name}" excluída.`);
              }}
            />
          </View>
        </View>
      ) : null}
      <TextInput
        value={name}
        onChangeText={setName}
        maxLength={60}
        placeholder="Nome da consulta"
        placeholderTextColor={theme.textSecondary}
        accessibilityLabel="Nome da consulta"
        style={input}
      />
      <Button
        label="Salvar filtros atuais"
        variant="secondary"
        onPress={() => {
          if (!name.trim()) {
            setStatus('Dê um nome à consulta para salvar.');
            return;
          }
          const id = saveQuery(name, scope ? { ...read(), scope } : read());
          if (!id) {
            setStatus(`Limite de ${QUERIES_LIMIT} consultas salvas. Exclua uma para criar outra.`);
            return;
          }
          setPicked(id);
          setStatus(`Consulta "${name.trim()}" salva.`);
          setName('');
        }}
      />
      {status ? (
        <ThemedText type="small" themeColor="textSecondary" accessibilityLiveRegion="polite">
          {status}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.two },
  list: { gap: Spacing.two },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  input: { minHeight: 44, borderRadius: 12, borderWidth: 1, paddingHorizontal: Spacing.three, fontSize: 16 },
});
